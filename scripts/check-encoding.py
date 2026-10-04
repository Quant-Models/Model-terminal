#!/usr/bin/env python3
"""Detect mojibake / encoding artifacts in documentation and source files.

Run from anywhere inside the repository:
    python scripts/check-encoding.py

Exit code 0 = clean, 1 = issues found (use in pre-commit / CI).
"""

import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

# Common mojibake signatures and corrupted character indicators
MOJIBAKE_PATTERNS = [
    "\ufffd",  # Unicode Replacement Character ()
    "â€",      # Windows-1252 / UTF-8 misdecodings
    "Ã©",      # Double-encoded UTF-8 artifacts
    "â\x80\x9d",
]

TARGET_EXTENSIONS = {".md", ".txt", ".ts", ".tsx", ".py", ".json", ".yml", ".yaml", ".html"}
IGNORE_DIRS = {".git", "node_modules", "dist", "build", ".next", "__pycache__",
               "coverage", "playwright-report", "test-results", "blob-report",
               ".venv", ".pytest_cache", ".vercel"}
SELF_NAME = "check-encoding.py"

# Resolve the repository root relative to this script, never process.cwd(),
# so the check behaves identically from any working directory.
REPO_ROOT = Path(__file__).resolve().parent.parent

# Windows-1252 has no mapping for these byte values; a lenient decoder keeps
# them as the raw C1 control codepoint. Mapping them back to a byte lets us
# reverse the corruption below.
_C1_RAW = {0x80, 0x81, 0x8D, 0x8F, 0x90, 0x9D}


def _char_to_byte(ch: str) -> bytes:
    o = ord(ch)
    if o in _C1_RAW:
        return bytes([o])
    return ch.encode("cp1252")


def _is_suspicious(s: str) -> bool:
    """True if a 2-4 char run reverses through cp1252 to a different non-ASCII char.

    The classic corruption: original UTF-8 bytes were decoded as Windows-1252
    and re-encoded as UTF-8. Decoding the run back recovers the true character.
    """
    for n in (4, 3, 2):
        if len(s) < n:
            continue
        try:
            bs = b"".join(_char_to_byte(c) for c in s[:n])
        except UnicodeEncodeError:
            continue
        if not bs or not 0xC2 <= bs[0] <= 0xF4:
            continue
        need = 1 if bs[0] < 0xE0 else 2 if bs[0] < 0xF0 else 3
        if len(bs) != need + 1:
            continue
        if any(not 0x80 <= b <= 0xBF for b in bs[1:]):
            continue
        try:
            decoded = bs.decode("utf-8")
        except UnicodeDecodeError:
            continue
        if len(decoded) == 1 and ord(decoded) != ord(s[0]):
            return True
    return False


def check_file(file_path: Path) -> list[str]:
    issues = []
    try:
        content = file_path.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        return ["File is not valid UTF-8"]

    for line_num, line in enumerate(content.splitlines(), 1):
        for pattern in MOJIBAKE_PATTERNS:
            if pattern in line:
                issues.append(f"Line {line_num}: Contains mojibake/replacement pattern '{pattern}'")
        if any(0xD800 <= ord(c) <= 0xDFFF for c in line):
            issues.append(f"Line {line_num}: Contains unpaired surrogate / CESU-8 artifact")
        if any(0x80 <= ord(c) <= 0x9F for c in line):
            issues.append(f"Line {line_num}: Contains C1 control / Windows-1252 byte artifact")
        if _is_suspicious(line):
            issues.append(f"Line {line_num}: Contains cp1252 misdecoding of UTF-8 (mojibake)")
    return issues


def main():
    if not REPO_ROOT.is_dir():
        sys.stderr.write(f"❌ Repository root not found: {REPO_ROOT}\n")
        sys.exit(1)
    root = REPO_ROOT
    failed = False

    for path in root.rglob("*"):
        if any(part in IGNORE_DIRS for part in path.parts):
            continue
        if path.name == SELF_NAME:
            continue
        if path.is_file() and path.suffix in TARGET_EXTENSIONS:
            file_issues = check_file(path)
            if file_issues:
                failed = True
                print(f"❌ Encoding issue in {path}:")
                for issue in file_issues:
                    print(f"   └── {issue}")

    if failed:
        sys.exit(1)
    else:
        print("✅ All checked files are clean UTF-8 with no detected mojibake.")


if __name__ == "__main__":
    main()
