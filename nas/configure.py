"""Generate private systemd credential sources for a new instance."""
from getpass import getpass
import json
import os
from pathlib import Path
import re
from urllib.parse import urlparse


def ask(prompt, secret=False):
    value = getpass(prompt + " ") if secret else input(prompt + " ").strip()
    if not value or any(ord(c)<32 for c in value):
        raise SystemExit("Leere oder ungültige Eingabe.")
    return value


def configure():
    os.umask(0o077)
    directory = Path("/etc/sysdatiq")
    directory.mkdir(mode=0o700, exist_ok=True)
    if any((directory/name).exists() for name in ("app.json", "imap.json")):
        raise SystemExit("Bestehende Zugangsdaten bleiben unverändert.")
    url = urlparse(ask("Interne HTTPS-Adresse ohne Pfad"))
    if url.scheme != "https" or not re.fullmatch(r"[a-zA-Z0-9.-]+", url.netloc) or url.path not in ("","/") or url.query or url.fragment:
        raise SystemExit("Interne HTTPS-Adresse mit gültigem Zertifikat angeben.")
    db = ask("Passwort der lokalen PostgreSQL-Rolle sysdatiq_nas (mind. 20 Zeichen)", True)
    admin = ask("E-Mail der Administration")
    password = ask("Einmaliges Startpasswort (12–200 Zeichen mit Groß- und Kleinbuchstaben)", True)
    if len(db)<20 or not 12<=len(password)<=200 or password.lower()==password or password.upper()==password:
        raise SystemExit("Passwortanforderungen prüfen.")
    app = {
        "App":{"AdminEmail": admin, "AdminPassword": password, "BaseUrl":"https://"+url.netloc,
               "DataKeyPath":"/var/lib/sysdatiq/keys","SeedDemo":False},
        "ConnectionStrings":{"Database":'Host=127.0.0.1;Database=sysdatiq_nas;Username=sysdatiq_nas;Maximum Pool Size=5;Password="'+db.replace('"','""')+'"'},
        "Storage":{"LocalPath":"/var/lib/sysdatiq/documents"},
        "Smtp":{"Host":ask("SMTP-Host (STARTTLS, Port 587)"), "Port":587, "From":ask("Absenderadresse"),
                "User":ask("SMTP-Benutzer"), "Password":ask("SMTP-App-Passwort",True)},
        "Logging":{"LogLevel":{"Default":"Warning"}}
    }
    imap={"Host":ask("IMAP-Host (TLS, Port 993)"),"User":ask("IMAP-Benutzer des eigenen Eingangspostfachs"),"Password":ask("IMAP-App-Passwort",True)}
    for name,data in (("app.json",app),("imap.json",imap)):
        with (directory/name).open("x") as target:
            json.dump(data,target)


if __name__ == "__main__":
    configure()
