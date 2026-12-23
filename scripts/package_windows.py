"""Build the offline setup download from the reviewed local sources."""
from pathlib import Path
from io import BytesIO
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "frontend/public/sysDATIQ-Setup.pyzw"


def build():
    # Fixed timestamps, no compression, normalized newlines for reproducible bytes.
    data = BytesIO()
    with ZipFile(data, "w") as archive:
        for path in ("sysDATIQ-Setup.pyw", "scripts/__init__.py", "scripts/update.py",
                     "scripts/windows_setup.py", "compose.yaml"):
            name = "__main__.py" if path == "sysDATIQ-Setup.pyw" else path
            entry = ZipInfo(name)
            entry.create_system = 3
            archive.writestr(entry, (ROOT/path).read_text(encoding="utf-8").encode())
    return data.getvalue()


if __name__ == "__main__":
    TARGET.write_bytes(build())
