"""Offline regression checks. No external servers, secrets or customer data."""
import io
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import inbox
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


class Mailbox:
    epoch = b"11"
    content = b"Hello"
    size = 5

    def __init__(self, host, port, ssl_context, timeout):
        assert ssl_context.check_hostname and ssl_context.verify_mode == 2
        assert port == 993 and timeout == 30

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def login(self, user, password):
        return "OK", []

    def select(self, name, readonly):
        assert name == "INBOX" and readonly
        return "OK", []

    def response(self, which):
        assert which == "UIDVALIDITY"
        return which, [self.epoch]

    def uid(self, operation, *args):
        if operation == "search":
            return "OK", [b"9"]
        assert operation == "fetch" and args[0] == "9"
        if args[1] == "(RFC822.SIZE)":
            return "OK", [b"1 (RFC822.SIZE %d)" % self.size]
        assert args[1] == "(BODY.PEEK[])"
        return "OK", [(b"1", self.content)]


class NasTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)

    def poll(self):
        with patch.object(inbox.imaplib, "IMAP4_SSL", Mailbox):
            return inbox.poll(dict(Host="mail.invalid", User="local", Password="fixture"), self.root)

    def test_uid(self):
        self.assertEqual(self.poll(), 1)
        self.assertEqual(self.poll(), 0)
        with patch.object(Mailbox, "epoch", b"12"):
            self.assertEqual(self.poll(), 1)
        self.assertEqual(len(list(self.root.rglob("*.eml"))), 2)

    def test_incomplete(self):
        with patch.object(Mailbox, "content", b"x"):
            with self.assertRaises(ValueError):
                self.poll()
        self.assertFalse(list(self.root.rglob("last")))
        self.assertEqual(self.poll(), 1)

    def test_oversize(self):
        with patch.object(Mailbox, "size", inbox.LIMIT+1):
            self.assertEqual(self.poll(), 0)
        self.assertEqual(len(list(self.root.rglob("*.oversize"))), 1)
        self.assertFalse(list(self.root.rglob("*.eml")))

    def test_images(self):
        photo = (ROOT / "frontend/e2e/fixtures/meter.png").read_bytes()
        for kind, fmt in (("photo","JPEG"), ("logo","PNG")):
            command = ["/usr/bin/python3","-I",ROOT / "backend/image.py",kind]
            result = subprocess.run(command, input=photo, capture_output=True, check=True)
            with Image.open(io.BytesIO(result.stdout)) as img:
                self.assertEqual(img.format, fmt)
                self.assertFalse(img.getexif())
            self.assertNotEqual(subprocess.run(command,input=b"broken").returncode, 0)


if __name__ == "__main__":
    os.umask(0o077)
    unittest.main()
