import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from verify_site import verify

class ManifestTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / "site"
        self.root.mkdir()
        (self.root / "index.html").write_text('<a href="lebenslauf.html">CV</a>', encoding="utf-8")
        (self.root / "lebenslauf.html").write_text('<a href="/">Home</a>', encoding="utf-8")
        (self.root / "404.html").write_text('Synthetic test route', encoding="utf-8")
        self.manifest = Path(self.temp.name) / "public-manifest.json"

    def write_manifest(self):
        files = []
        for f in self.root.iterdir():
            b = f.read_bytes()
            files.append({"path": f.name, "bytes": len(b), "sha256": hashlib.sha256(b).hexdigest()})
        self.manifest.write_text(json.dumps({"schema_version": 1, "files": files}), encoding="utf-8")

    def test_exact_site(self):
        self.write_manifest()
        self.assertEqual(verify(self.root, self.manifest), 3)

    def test_tampered_file(self):
        self.write_manifest()
        (self.root / "index.html").write_text("changed", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "File mismatch"):
            verify(self.root, self.manifest)

    def test_unmanifested_file(self):
        self.write_manifest()
        (self.root / "unexpected.txt").write_text("extra", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "manifest differ"):
            verify(self.root, self.manifest)

    def test_missing_link(self):
        (self.root / "index.html").write_text('<a href="missing.html">missing</a>', encoding="utf-8")
        self.write_manifest()
        with self.assertRaisesRegex(ValueError, "Missing"):
            verify(self.root, self.manifest)
