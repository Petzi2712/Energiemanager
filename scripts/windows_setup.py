"""Opt-in, per-user Windows launcher for the application update service."""
from contextlib import contextmanager
from pathlib import Path
import subprocess
import sys
import webbrowser
import zipfile
if __package__:
    from . import update as host
else:
    import update as host

PACKAGE = Path(__file__).resolve().parents[1]
NAME = "sysDATIQ Updates"
RUN = r"Software\Microsoft\Windows\CurrentVersion\Run"


def bundled(path):
    if PACKAGE.is_file():
        with zipfile.ZipFile(PACKAGE) as package:
            return package.read(path)
    return (PACKAGE/path).read_bytes()


def select_installation(folder):
    folder = folder.resolve(strict=True)
    compose = folder/"compose.yaml"
    host.check(compose.is_file() and (folder/".env").is_file(),
               "Den bisherigen sysDATIQ-Ordner mit compose.yaml und .env wählen.")
    host.check(compose.read_text(encoding="utf-8") == bundled("compose.yaml").decode("utf-8").replace("\r\n", "\n"),
               "Die Docker-Konfiguration weicht vom Standard ab. Installation prüfen.")
    host.ROOT = folder
    host.DATA = folder/".sysdatiq-updates"
    host.STATE = host.DATA/"state.json"


def identify():
    if host.STATE.exists():
        state = host.load_state()
        host.check(not state.get("switching"), "Ein Versionswechsel ist noch nicht abgeschlossen.")
    else:
        slot = host.slot_for(host.config(None)["name"], host.running_version(None), False)
        state = dict(active=slot, previous=None)
    active = state["active"]
    host.check(host.semver(active["version"]) >= (1, 2, 0),
               "Die Verwaltung in der Anwendung erfordert mindestens Version 1.2.0.")
    services = host.containers(active)
    host.check(all(service["State"]["Running"] for service in services.values()),
               "Zuerst die bestehende Anwendung in Docker Desktop starten.")
    directory = services["web"]["Config"]["Labels"].get("com.docker.compose.project.working_dir", "")
    if directory and Path(directory).drive:
        host.check(Path(directory).resolve() == host.ROOT,
                   "Dieses Docker-Projekt gehört zu einem anderen Installationsordner.")
    host.healthy(active)
    return state


@contextmanager
def registration():
    import winreg
    with winreg.CreateKeyEx(winreg.HKEY_CURRENT_USER, RUN, 0,
                            winreg.KEY_QUERY_VALUE | winreg.KEY_SET_VALUE) as key:
        def read():
            try:
                return winreg.QueryValueEx(key, NAME)[0]
            except FileNotFoundError:
                return None

        def write(value):
            if value is not None:
                winreg.SetValueEx(key, NAME, 0, winreg.REG_SZ, value)
            elif read() is not None:
                winreg.DeleteValue(key, NAME)
        yield read, write


def install(state, pythonw, supervisor=host):
    script = supervisor.DATA/"background.py"
    args = [str(pythonw), "-I", str(script), "background"]
    command = subprocess.list2cmdline(args)
    supervisor.check(len(command) <= 260, "Der Pfad für den Windows-Autostart ist zu lang.")
    with registration() as (read, write):
        previous = read()
        supervisor.check(previous in (None,command),
                   "Eine andere Installation ist registriert. Zuerst deren Autostart deaktivieren.")
        if not supervisor.STATE.exists():
            supervisor.save(state)
        temp = script.with_suffix(".tmp")
        temp.write_bytes(bundled("scripts/update.py"))
        temp.replace(script)
        # Replacing the launcher never replaces the existing state or Docker volumes.
        enabled = supervisor.DATA/"background.enabled"
        was_enabled = enabled.exists()
        try:
            enabled.touch()
            write(command)
            subprocess.Popen(args, cwd=supervisor.ROOT, stdin=subprocess.DEVNULL,
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                             creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        except OSError:
            if not was_enabled:
                enabled.unlink(missing_ok=True)
            write(previous)
            raise


def disable():
    with registration() as (read, write):
        entry = read()
        host.check(entry and str(host.DATA/"background.py") in entry,
                   "Dieser Ordner hat keinen registrierten Autostart.")
        write(None)
        (host.DATA/"background.enabled").unlink(missing_ok=True)


def wizard(root):
    import tkinter as tk
    from tkinter import filedialog, messagebox, ttk
    from concurrent.futures import ThreadPoolExecutor

    root.title("sysDATIQ  ·  Software-Updates")
    root.resizable(False, False)
    panel = ttk.Frame(root, padding=22)
    panel.pack()
    ttk.Label(panel, text="Updates in sysDATIQ verwalten", font=("Segoe UI", 15, "bold")).pack(anchor="w")
    ttk.Label(panel, text="Docker Desktop und sysDATIQ müssen laufen. Wählen Sie den bisherigen "
              "Installationsordner mit Ihrer .env-Datei.", wraplength=480).pack(anchor="w", pady=12)
    path = tk.StringVar(value=str(PACKAGE if (PACKAGE/".env").is_file() else Path(r"C:\Energiemanager")))
    row = ttk.Frame(panel)
    row.pack(fill="x")
    field = ttk.Entry(row, textvariable=path, width=52)
    field.pack(side="left", fill="x", expand=True)

    def choose():
        folder = filedialog.askdirectory(title="Bestehende Installation wählen", mustexist=True)
        if folder:
            path.set(folder)

    browse = ttk.Button(row, text="Ordner wählen …", command=choose)
    browse.pack(side="right", padx=(8,0))
    ttk.Label(panel, wraplength=480, text="Mit „Aktivieren“ startet sysDATIQ Updates künftig bei Ihrer "
              "Windows-Anmeldung und verbindet sich mit Docker Desktop. Die Anwendung startet dabei mit. "
              "Jeder Versionswechsel erfordert Ihre Bestätigung in sysDATIQ.").pack(anchor="w", pady=15)
    status = tk.StringVar()
    ttk.Label(panel, wraplength=480, textvariable=status).pack(anchor="w")
    actions = ttk.Frame(panel)
    actions.pack(fill="x", pady=(12,0))
    worker = ThreadPoolExecutor(max_workers=1)

    def activate():
        pythonw = Path(sys.executable).with_name("pythonw.exe")
        host.check(pythonw.is_file(), "Python für Windows mit pythonw.exe installieren.")
        with host.lock():
            state = identify()
            url = host.endpoint(state["active"])
            install(state, pythonw)
        return url.replace("127.0.0.1", "localhost")+"/?settings=updates"

    def begin(enable):
        try:
            select_installation(Path(path.get()))
        except (RuntimeError, OSError) as exc:
            messagebox.showerror(NAME, str(exc))
            return
        for item in (on, off, browse, field):
            item.configure(state="disabled")
        root.protocol("WM_DELETE_WINDOW", lambda: None)
        status.set("Verbindung wird geprüft …" if enable else "Autostart wird deaktiviert …")
        task = worker.submit(activate if enable else disable)

        def finish():
            if not task.done():
                root.after(150, finish)
                return
            root.protocol("WM_DELETE_WINDOW", root.destroy)
            for item in (on, off, browse, field):
                item.configure(state="normal")
            status.set("")
            try:
                url = task.result()
            except RuntimeError as exc:
                messagebox.showerror(NAME, str(exc))
                return
            except Exception:
                messagebox.showerror(NAME, "Docker Desktop, laufende Installation und Schreibrechte prüfen. "
                    "Bereits laufende Update-Helfer erst nach Abschluss laufender Updates schließen.")
                return
            if enable:
                messagebox.showinfo(NAME, "Autostart aktiviert. Öffnen Sie in sysDATIQ die Einstellungen. "
                    "Es kann bis zu einer Minute dauern, bis die Verbindung angezeigt wird.")
                webbrowser.open(url)
            else:
                messagebox.showinfo(NAME, "Autostart deaktiviert. Die Verbindung endet nach der laufenden Aktion. "
                                    "Ihre Anwendung und Daten bleiben erhalten.")
            root.destroy()
        root.after(150, finish)

    off = ttk.Button(actions, text="Autostart deaktivieren", command=lambda: begin(False))
    off.pack(side="left")
    on = ttk.Button(actions, text="Aktivieren", command=lambda: begin(True))
    on.pack(side="right")
    root.deiconify()
    root.mainloop()
    worker.shutdown()
