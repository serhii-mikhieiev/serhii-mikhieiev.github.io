"""Validate a completed, reviewed static site against its exact manifest."""
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path, PurePosixPath
import posixpath
import re
import sys
from urllib.parse import unquote, urlsplit

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []

    def handle_starttag(self, tag, attrs):
        self.urls.extend(value for key, value in attrs if value and key in {"href", "src", "poster", "data"})

def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()

def verify(root, manifest_path):
    if not root.is_dir():
        raise ValueError("Completed site directory is required")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("schema_version") != 1:
        raise ValueError("Unsupported manifest schema")
    entries = {}
    for entry in manifest["files"]:
        name = entry["path"]
        rel = PurePosixPath(name)
        if rel.is_absolute() or "\\" in name or name != rel.as_posix() or any(part in {"..", "."} or part.startswith(".") for part in rel.parts):
            raise ValueError("Unsafe path: " + name)
        if name in entries:
            raise ValueError("Duplicate manifest path: " + name)
        if not re.fullmatch(r"[a-f0-9]{64}", entry["sha256"]):
            raise ValueError("Invalid manifest hash: " + name)
        entries[name] = entry
    actual = {}
    for file in root.rglob("*"):
        if file.is_symlink():
            raise ValueError("Symlinks are prohibited")
        if file.is_file():
            name = file.relative_to(root).as_posix()
            if any(part.startswith(".") for part in PurePosixPath(name).parts):
                raise ValueError("Hidden file: " + name)
            if file.suffix.lower() in {".zip", ".7z", ".bak", ".env", ".pem", ".key"} or "private_signed" in name.casefold():
                raise ValueError("Excluded artifact: " + name)
            actual[name] = file
    if set(entries) != set(actual):
        raise ValueError("Site and manifest differ")
    if not {"index.html", "lebenslauf.html", "404.html"}.issubset(actual):
        raise ValueError("Required Pages routes absent")
    approved_external = set(manifest.get("approved_external_urls", []))
    for name, file in actual.items():
        entry = entries[name]
        if file.stat().st_size != entry["bytes"] or digest(file) != entry["sha256"]:
            raise ValueError("File mismatch: " + name)
        if file.suffix.lower() != ".html":
            continue
        document = file.read_text(encoding="utf-8")
        if re.search(r"drive\.google\.com|docs\.google\.com|[A-Za-z]:[\\/](?:Users|Desktop)|BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY", document, re.I):
            raise ValueError("Private URL or local path in " + name)
        parser = Links()
        parser.feed(document)
        for url in parser.urls:
            parts = urlsplit(url)
            if parts.scheme == "data":
                continue
            if parts.scheme or parts.netloc:
                if parts.scheme not in {"https", "mailto"} or url not in approved_external:
                    raise ValueError("Unapproved external link in " + name)
                continue
            if not parts.path:
                continue
            raw_path = unquote(parts.path)
            target = posixpath.normpath(raw_path.lstrip("/") if raw_path.startswith("/") else posixpath.join(posixpath.dirname(name), raw_path))
            if target == "." or raw_path.endswith("/"):
                target = posixpath.join("" if target == "." else target, "index.html")
            if target.startswith("../") or target not in actual:
                raise ValueError("Missing or escaping local link in " + name + ": " + url)
    return len(actual)

if __name__ == "__main__":
    try:
        count = verify(Path(sys.argv[1]), Path(sys.argv[2]))
        print(f"Manifest and static HTML links verified: {count} files")
    except (ValueError, KeyError, OSError, IndexError) as exc:
        print(f"FAILED: {exc}", file=sys.stderr)
        sys.exit(1)
