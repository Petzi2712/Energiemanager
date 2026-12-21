"""One read-only IMAPS poll. A systemd timer schedules retries."""
import hashlib
import imaplib
import json
import os
import re
import shutil
import ssl
import sys
import tempfile
from pathlib import Path

LIMIT = 12 * 1024 * 1024


def checked(reply):
    status, data = reply
    if status != "OK":
        raise RuntimeError("IMAP")
    return data


def write(path, value):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        try:
            tmp.write(value)
            tmp.flush()
            os.fsync(tmp.fileno())
            os.replace(tmp.name, path)
        finally:
            Path(tmp.name).unlink(missing_ok=True)
    fd = os.open(path.parent, os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def poll(cfg, root):
    identity = hashlib.sha256(json.dumps([cfg["Host"], cfg["User"]]).encode()).hexdigest()
    context = ssl.create_default_context()
    context.minimum_version = ssl.TLSVersion.TLSv1_2
    with imaplib.IMAP4_SSL(cfg["Host"], int(cfg.get("Port", 993)), ssl_context=context, timeout=30) as box:
        checked(box.login(cfg["User"], cfg["Password"]))
        checked(box.select("INBOX", readonly=True))
        epoch = int(box.response("UIDVALIDITY")[1][0])
        directory = root / identity / str(epoch)
        directory.mkdir(parents=True, exist_ok=True, mode=0o700)
        cursor = directory / "last"
        last = int(cursor.read_text()) if cursor.exists() else 0
        data = checked(box.uid("search", None, "UID", f"{last+1}:*"))
        ids = sorted(uid for uid in map(int, data[0].split()) if uid > last)
        count = 0
        for uid in ids[:25]:
            dest = directory / f"{uid}.eml"
            size = checked(box.uid("fetch", str(uid), "(RFC822.SIZE)"))[0]
            length = int(re.search(rb"RFC822.SIZE (\d+)", size)[1])
            if length > LIMIT:
                print(f"IMAP UID {uid} exceeds size limit; retained on server", file=sys.stderr)
                write(directory / f"{uid}.oversize", str(length).encode())
            elif not dest.exists():
                if shutil.disk_usage(root).free < length + 128 * 1024 * 1024:
                    raise OSError("storage")
                parts = checked(box.uid("fetch", str(uid), "(BODY.PEEK[])"))
                body = next(part[1] for part in parts if isinstance(part, tuple))
                if len(body) != length:
                    raise ValueError("size")
                write(dest, body)
                count += 1
            write(cursor, str(uid).encode())
        return count


if __name__ == "__main__":
    os.umask(0o077)
    try:
        credentials = Path(os.environ["CREDENTIALS_DIRECTORY"]) / "imap.json"
        print("IMAP saved", poll(json.loads(credentials.read_text()), Path("/var/lib/sysdatiq-inbox")))
    except Exception as error:
        print("IMAP failed", type(error).__name__, file=sys.stderr)
        sys.exit(1)
