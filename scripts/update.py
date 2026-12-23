"""sysDATIQ host-side Compose supervisor. Python 3.10+, standard library only."""
import argparse
from contextlib import contextmanager
import io
import logging
from logging.handlers import RotatingFileHandler
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import time
import threading
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / ".sysdatiq-updates"
STATE = DATA / "state.json"
REPO = "Petzi2712/Energiemanager"
PROJECT = "backend/Energy.Api.csproj"
VOLUMES = {"db": ("postgres_data", "/var/lib/postgresql/data"),
           "api": ("data_keys", "/app/keys"), "storage": ("blob_data", "/data"),
           "mail": ("mail_data", "/data")}


def check(condition, message):
    if not condition:
        raise RuntimeError(message)


def semver(v):
    check(re.fullmatch(r"(?:0|[1-9]\d{0,3})(?:\.(?:0|[1-9]\d{0,3})){2}", v), "Ungültige Versionsnummer")
    return tuple(map(int, v.split(".")))


def version(source):
    value = ET.fromstring(source).findtext("PropertyGroup/Version", "")
    semver(value)
    return value


def read_url(url, limit=1024*1024):
    req = Request(url, headers={"User-Agent": "sysDATIQ-updater"})
    with urlopen(req, timeout=30) as response:
        check(response.url.startswith("https://"), "HTTPS erforderlich")
        data = response.read(limit+1)
        check(len(data) <= limit, "Download zu groß")
        return data


def github():
    head = json.loads(read_url("https://api.github.com/repos/"+REPO+"/commits/main"))["sha"]
    check(re.fullmatch("[0-9a-f]{40}", head), "Ungültiger Commit")
    return version(read_url(f"https://raw.githubusercontent.com/{REPO}/{head}/{PROJECT}")), head


def prepare(folder, release):
    latest, commit = release
    check(github() == release, "GitHub-Stand verändert. Erneut bestätigen.")
    data = read_url(f"https://codeload.github.com/{REPO}/zip/{commit}", 64*1024*1024)
    folder.mkdir()
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        check(archive.comment == commit.encode(), "Archiv gehört nicht zum bestätigten Commit")
        check(sum(m.file_size for m in archive.infolist()) < 256*1024*1024, "Archiv zu groß")
        for entry in archive.infolist():
            if entry.is_dir():
                continue
            parts = entry.filename.split("/")[1:]
            if not parts or parts[0] not in ("frontend", "backend", "compose.yaml", ".dockerignore"):
                continue
            check(all(re.fullmatch(r"[a-zA-Z0-9_. @()+-]+", part) and not part.endswith((".", " "))
                      and not Path(part).is_reserved() and not part.startswith(".env") for part in parts),
                  "Unerwarteter Archivpfad")
            target = folder.joinpath(*parts)
            target.parent.mkdir(exist_ok=True, parents=True)
            with target.open("xb") as out:
                out.write(archive.read(entry))
    check(version((folder/PROJECT).read_bytes()) == latest and
          json.loads((folder/"frontend/package.json").read_bytes())["version"] == latest,
          "Frontend und API passen nicht zum Angebot")
    # The host never executes scripts or Compose instructions from the download.
    check((ROOT/"compose.yaml").read_text(encoding="utf-8") ==
          (folder/"compose.yaml").read_text(encoding="utf-8"),
          "Geänderte Docker-Architektur. Manuelles Update erforderlich.")


def run(*args, stdin=None, timeout=180, visible=False):
    # pythonw has no console. Do not open a window for every Docker poll.
    options = {}
    if os.name == "nt" and sys.stdout is None:
        options = dict(creationflags=subprocess.CREATE_NO_WINDOW, stderr=subprocess.PIPE)
        if stdin is None:
            options["stdin"] = subprocess.DEVNULL
        visible = False
    result = subprocess.run(["docker", *args], input=stdin, timeout=timeout,
                            stdout=None if visible else subprocess.PIPE, check=True, **options)
    return result.stdout or b""


def compose(slot, *args, **kw):
    options = ["compose", "--project-directory", str(ROOT), "-f", str(ROOT/"compose.yaml")]
    if (ROOT/".env").is_file():
        options += ["--env-file", str(ROOT/".env")]
    if slot:
        options += ["-p", slot["name"]]
        if slot["managed"]:
            options += ["-f", str(DATA/slot["name"]/"build.json")]
    return run(*options, *args, **kw)


def config(slot):
    return json.loads(compose(slot, "config", "--format", "json"))


def slot_for(name, ver, managed):
    check(re.fullmatch("[a-z0-9][a-z0-9_-]*", name), "Projektname prüfen")
    semver(ver)
    return dict(name=name, version=ver, managed=managed)


def prepare_slot(old, release):
    name = "sdq-"+secrets.token_hex(8)
    folder = DATA/name
    folder.mkdir()
    source = folder/"source"
    prepare(source, release)
    override = {"services": {svc: {"build": {"context": source.as_posix()}}
                             for svc in ("api", "web")}}
    (folder/"build.json").write_text(json.dumps(override), encoding="utf-8")
    new = slot_for(name, release[0], True)
    conf = config(new)
    check(conf["name"] == name and name != old["name"], "Projektkonflikt")
    for volume, _ in VOLUMES.values():
        check(conf["volumes"][volume]["name"] == name+"_"+volume, "Keine isolierten Volumes")
    names = run("volume", "ls", "-q").decode().splitlines()
    check(not any(v.startswith(name+"_") for v in names), "Projekt existiert bereits")
    compose(new, "build", "api", "web", visible=True, timeout=3600)
    compose(new, "create", "--no-build", "db", "storage", "mail", "api", "web", timeout=600)
    return new


def containers(slot):
    ids = compose(slot, "ps", "-aq").decode().split()
    check(len(ids) == 5, "Alle fünf Container müssen vorhanden sein")
    result = {}
    for item in json.loads(run("inspect", *ids)):
        labels = item["Config"]["Labels"]
        check(labels["com.docker.compose.project"] == slot["name"], "Projekt stimmt nicht überein")
        result[labels["com.docker.compose.service"]] = item
    check(set(result) == set(VOLUMES) | {"web"}, "Unerwartete Dienste")
    return result


def stop(slot):
    compose(slot, "stop", "-t", "90", timeout=600)
    check(all(not x["State"]["Running"] for x in containers(slot).values()), "Stopp unvollständig")


def copy_volumes(old, new):
    source, target = containers(old), containers(new)
    for service, (volume, path) in VOLUMES.items():
        def mounted(slot, info):
            check(not info["State"]["Running"], "Kopie nur im Stillstand")
            matches = [m["Name"] for m in info["Mounts"] if m["Destination"] == path and m["Type"] == "volume"]
            check(matches == [slot["name"]+"_"+volume], "Unerwartetes Datenvolume")
            return matches[0]
        src, dst = mounted(old, source[service]), mounted(new, target[service])
        check(src != dst and target[service]["State"]["Status"] == "created", "Ziel ist nicht neu")
        if service == "db":
            check(source["db"]["State"]["ExitCode"] == 0, "PostgreSQL nicht sauber beendet")
        run("run", "--rm", "--network", "none", "--read-only",
            "--mount", "type=volume,source="+src+",target=/source,readonly",
            "--mount", "type=volume,source="+dst+",target=/target",
            "--entrypoint", "sh", source["db"]["Image"], "-ec",
            'test -z "$(ls -A /target)" && cp -a /source/. /target/ && diff -qr /source /target',
            timeout=14400)


def endpoint(slot):
    port = config(slot)["services"]["web"]["ports"][0]["published"]
    return "http://127.0.0.1:"+str(int(port))


def running_version(slot):
    with urlopen(endpoint(slot)+"/api/health", timeout=5) as response:
        info = json.load(response)
    check(info["status"] == "ok", "Webdienst ist nicht bereit")
    semver(info["version"])
    return info["version"]


def healthy(slot):
    url = endpoint(slot)
    for _ in range(25):
        try:
            with urlopen(url+"/api/health", timeout=3) as response:
                info = json.load(response)
            check(info["version"] == slot["version"] and info["status"] == "ok", "Version prüfen")
            with urlopen(url+"/", timeout=3) as response:
                check(b'id="root"' in response.read(65536), "Weboberfläche fehlt")
            if all(x["State"]["Running"] for x in containers(slot).values()):
                return
        except (OSError, RuntimeError, ValueError, KeyError):
            pass
        time.sleep(2)
    raise RuntimeError("Startprüfung fehlgeschlagen")


def start(slot):
    # Never silently create an empty stack if an operator has removed the old one.
    containers(slot)
    compose(slot, "up", "-d", "--no-build", "--no-recreate", "--wait", "--wait-timeout", "150", timeout=420)
    healthy(slot)


def save(state):
    tmp = STATE.with_suffix(".tmp")
    with tmp.open("w", encoding="utf-8") as file:
        json.dump(state, file, indent=2)
        file.flush()
        os.fsync(file.fileno())
    tmp.replace(STATE)


def recover(state):
    if state.get("switching"):
        stop(state["switching"])
        start(state["active"])
        state.pop("switching")
        save(state)


def switch(state, target, upgrade):
    old = state["active"]
    check(old["name"] != target["name"], "Kein getrenntes Projekt")
    check(not any(x["State"]["Running"] for x in containers(target).values()),
          "Ziel ist bereits in Betrieb")
    healthy(old)
    state["switching"] = target
    save(state)
    try:
        stop(old)
        if upgrade:
            copy_volumes(old, target)
        start(target)
        next_state = dict(active=target, previous=old if upgrade else None)
        save(next_state)
    except BaseException:
        recover(state)
        raise
    state.clear()
    state.update(next_state)


# Fixed protocol, no host port, no Docker socket in a container.
EXCHANGE = """
set -eu
cd /tmp
temp=$(mktemp)
cat > "$temp"
mv "$temp" sysdatiq-update.json
if [ -f sysdatiq-confirm.json ]; then
  head -c 1024 sysdatiq-confirm.json
  rm -f sysdatiq-confirm.json
fi
"""


def exchange(state, offer):
    data = compose(state["active"], "exec", "-T", "api", "sh", "-ec", EXCHANGE,
                   stdin=json.dumps(offer).encode(), timeout=20)
    if not data:
        return None
    try:
        return json.loads(data)
    except ValueError:
        return None


def authorize(job, offer, current):
    if not isinstance(job, dict) or job.get("ticket") != offer["ticket"] or offer["busy"]:
        return None
    if (job.get("action") == "background" and job.get("version") == current
            and offer.get("canEnable") and offer.get("mode") == "manual"):
        return "background"
    if job.get("action") == "check" and job.get("version") == current:
        return "check"
    if job.get("action") == "update" and offer["latest"] and job.get("version") == offer["latest"]:
        if semver(offer["latest"]) > semver(current):
            return "update"
    if job.get("action") == "rollback" and offer["previous"] and job.get("version") == offer["previous"]:
        if semver(offer["previous"]) < semver(current):
            return "rollback"
    return None


@contextmanager
def building(state, offer):
    done = threading.Event()
    def heartbeat():
        while not done.wait(12):
            try:
                exchange(state, offer)
            except Exception:
                return
    worker = threading.Thread(target=heartbeat, daemon=True)
    worker.start()
    try:
        yield
    finally:
        done.set()
        worker.join()


def enable_background(state):
    # Only use the installation and interpreter already running this helper.
    # No command, path or executable is supplied by the browser.
    check(sys.platform == "win32", "Autostart nur unter Windows verfügbar.")
    if __package__:
        from .windows_setup import install
    else:
        from windows_setup import install
    pythonw = Path(sys.executable).with_name("pythonw.exe")
    check(pythonw.is_file(), "Python für Windows mit pythonw.exe installieren.")
    install(state, pythonw, supervisor=sys.modules[__name__])


def watch(state, background=False):
    next_check = 0
    release = None
    message = ""
    failed = False
    ticket = secrets.token_hex(24)
    while not background or (DATA/"background.enabled").is_file():
        if time.monotonic() >= next_check:
            try:
                new = github()
            except Exception as exc:
                logging.warning("GitHub nicht erreichbar (%s)", type(exc).__name__)
                new = None
            if new != release:
                ticket = secrets.token_hex(24)
            release = new
            checked = int(time.time())
            next_check = time.monotonic()+300
        offer = dict(ticket=ticket, latest=release[0] if release else None,
                     commit=release[1] if release else None, busy=False,
                     previous=(state.get("previous") or {}).get("version"), message=message,
                     mode="background" if background else "manual", checkedAt=checked, failed=failed,
                     canEnable=not background and sys.platform == "win32" and (ROOT/"scripts"/"windows_setup.py").is_file())
        job = exchange(state, offer)
        action = authorize(job, offer, state["active"]["version"])
        if action == "background":
            ticket = secrets.token_hex(24)
            try:
                exchange(state, dict(offer, busy=True, ticket=ticket, message="Windows-Autostart wird eingerichtet."))
                enable_background(state)
                # Release host.lock so the detached process takes over.
                return
            except Exception as exc:
                logging.error("Autostart fehlgeschlagen (%s)", type(exc).__name__)
                failed = True
                message = "Autostart konnte nicht aktiviert werden. Bitte die Windows-Einrichtung verwenden."
                continue
        if action == "check":
            ticket = secrets.token_hex(24)
            exchange(state, dict(offer, busy=True, ticket=ticket, message="GitHub wird geprüft …", failed=False))
            next_check = 0
            continue
        if not action:
            time.sleep(6)
            continue

        ticket = secrets.token_hex(24)
        update = action == "update"
        progress = dict(offer, busy=True, ticket=ticket, failed=False,
                        message="Paket wird geprüft und die neue Version wird gebaut." if update else "Rückwechsel läuft.")
        exchange(state, progress)
        try:
            with building(state, progress):
                target = prepare_slot(state["active"], release) if update else state["previous"]
            exchange(state, dict(progress, message="Dienste werden umgeschaltet. Die Verbindung wird kurz unterbrochen."))
            switch(state, target, update)
            message = "Version "+target["version"]+" ist aktiv."
            failed = False
        except Exception as exc:
            if state.get("switching"):
                raise
            failed = True
            logging.error("Versionswechsel fehlgeschlagen (%s)", type(exc).__name__)
            if isinstance(exc, RuntimeError):
                reason = str(exc)
            elif isinstance(exc, (OSError, zipfile.BadZipFile)):
                reason = "Download und freien Speicherplatz prüfen."
            else:
                reason = "Docker Desktop, Speicherplatz und Internetverbindung prüfen."
            message = "Wechsel fehlgeschlagen. Version "+state["active"]["version"]+" bleibt aktiv. "+reason
        next_check = 0


@contextmanager
def lock():
    DATA.mkdir(exist_ok=True)
    with (DATA/"host.lock").open("a+b") as handle:
        handle.seek(0)
        if os.name == "nt":
            import msvcrt
            msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield


def load_state():
    state = json.loads(STATE.read_text(encoding="utf-8"))
    for key in ("active", "previous", "switching"):
        if key == "active" or state.get(key):
            slot_for(state[key]["name"], state[key]["version"], state[key]["managed"])
    return state


def background_session():
    with lock():
        state = load_state()
        recover(state)
        start(state["active"])
        watch(state, background=True)


def background():
    # Windows sign-in can precede Docker Desktop by several minutes. Only ever
    # resume a project explicitly enrolled by the local setup wizard.
    log = RotatingFileHandler(DATA/"background.log", maxBytes=128*1024,
                              backupCount=1, encoding="utf-8")
    logging.basicConfig(handlers=[log], format="%(asctime)s %(message)s", level=logging.INFO)
    delay = 5
    while (DATA/"background.enabled").is_file():
        try:
            background_session()
        except Exception as exc:
            logging.warning("Verbindung unterbrochen (%s). Neuer Versuch in %d s.", type(exc).__name__, delay)
            time.sleep(delay)
            delay = min(delay*2, 60)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["watch", "rollback", "start", "status", "background"], default="watch", nargs="?")
    args = parser.parse_args()
    if args.mode == "background":
        background()
        return
    with lock():
        if STATE.exists():
            state = load_state()
        else:
            name = config(None)["name"]
            state = dict(active=slot_for(name, running_version(None), False), previous=None)
            healthy(state["active"])
            save(state)
        print(json.dumps(state, indent=2), flush=True)
        if args.mode == "status":
            return
        recover(state)
        if args.mode == "rollback":
            check(state["previous"], "Kein Rückwechsel verfügbar")
            print("Spätere Änderungen bleiben nur im gestoppten Projekt.")
            check(input("Zum Rückwechsel die frühere Versionsnummer eingeben: ") == state["previous"]["version"], "Abgebrochen")
            switch(state, state["previous"], False)
        else:
            start(state["active"])
            if args.mode == "watch":
                current = state["active"]["version"]
                if semver(current) < (1, 2, 0):
                    release = github()
                    check(semver(release[0]) >= (1, 2, 0), "Noch kein kompatibles Update veröffentlicht")
                    print(f"Erstupdate {current} auf {release[0]} ({release[1]}).")
                    print("Alle Benutzer abmelden. Sicherung prüfen. Platz für alle vier Datenvolumes erforderlich.")
                    check(input("Zum Bestätigen neue Versionsnummer eingeben: ").strip() == release[0], "Abgebrochen")
                    target = prepare_slot(state["active"], release)
                    switch(state, target, True)
                print("Update-Helfer läuft. Dieses Fenster offen lassen.", flush=True)
                watch(state)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(0)
    except Exception as error:
        print("Update-Helfer gestoppt:", error, file=sys.stderr)
        sys.exit(1)
