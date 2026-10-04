#!/usr/bin/env python3
"""Repair cp1252-roundtrip mojibake and strip UTF-8 BOMs in text/source files.

The corruption: original UTF-8 bytes were decoded as Windows-1252 (with a
lenient decoder that turns undefined C1 bytes into literal control chars),
then re-encoded as UTF-8. This reverses that: each char is mapped back to its
cp1252 byte, the byte run is decoded as UTF-8, and the result replaces the
run. Lines are otherwise untouched (line endings preserved). Files with a
UTF-8 BOM get it stripped (strict UTF-8, no BOM).

Usage:
    python scripts/repair-encoding.py            # dry-run: preview only, no writes
    python scripts/repair-encoding.py --dry-run  # same, explicit
    python scripts/repair-encoding.py --write    # apply fixes (writes in repo only)
"""

import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

# Resolve the repository root relative to this script, never process.cwd(),
# so writes always stay inside the checkout regardless of the caller's cwd.
REPO_ROOT = Path(__file__).resolve().parent.parent

TARGET_EXTENSIONS = {".md", ".txt", ".ts", ".tsx", ".py", ".json", ".yml", ".yaml", ".html"}
IGNORE_DIRS = {".git", "node_modules", "dist", "build", ".next", "__pycache__", ".agents", ".gemini",
               "coverage", "playwright-report", "test-results", "blob-report",
               ".venv", ".pytest_cache", ".vercel"}
# These files intentionally contain literal mojibake samples (pattern docs)
# and must never be "repaired".
SKIP_FILES = {"check-encoding.py", "repair-encoding.py"}

# Windows-1252 has no mappings for these byte values; lenient decoders keep
# them as the raw C1 control codepoint, which we map straight back to a byte.
C1_TO_BYTE = {0x80, 0x81, 0x8D, 0x8F, 0x90, 0x9D}


def char_to_byte(ch: str) -> bytes:
    o = ord(ch)
    if o in C1_TO_BYTE:
        return bytes([o])
    return ch.encode("cp1252")


def is_lead(b: int) -> bool:
    return 0xC2 <= b <= 0xF4


def is_cont(b: int) -> bool:
    return 0x80 <= b <= 0xBF


def try_reverse(s: str):
    """Reverse-decode a 2-, 3-, or 4-char mojibake window. Returns (length, char) or None."""
    for n in (4, 3, 2):
        if len(s) < n:
            continue
        try:
            bs = b"".join(char_to_byte(c) for c in s[:n])
        except UnicodeEncodeError:
            continue
        if not bs or not is_lead(bs[0]):
            continue
        expected = 1 if bs[0] < 0xE0 else 2 if bs[0] < 0xF0 else 3
        if len(bs) != expected + 1:
            continue
        if not all(is_cont(b) for b in bs[1:]):
            continue
        try:
            decoded = bs.decode("utf-8")
        except UnicodeDecodeError:
            continue
        if len(decoded) == 1 and ord(decoded) != ord(s[0]):
            return n, decoded
    return None


# Isolated C1 controls that remain after window reversal are single-byte
# cp1252 survivors. Byte 0x97 in cp1252 is an EM DASH.
ISOLATED_CONTROL_MAP = {0x97: "\u2014"}


def repair_text(text: str) -> str:
    out = []
    i = 0
    n = len(text)
    while i < n:
        res = try_reverse(text[i:])
        if res is not None:
            length, char = res
            out.append(char)
            i += length
        else:
            ch = text[i]
            repl = ISOLATED_CONTROL_MAP.get(ord(ch))
            out.append(repl if repl is not None else ch)
            i += 1
    return "".join(out)


def main() -> None:
    if not REPO_ROOT.is_dir():
        sys.stderr.write(f"❌ Repository root not found: {REPO_ROOT}\n")
        sys.exit(1)
    if "--dry-run" in sys.argv and "--write" in sys.argv:
        sys.stderr.write("❌ Use either --dry-run or --write, not both.\n")
        sys.exit(1)
    write_mode = "--write" in sys.argv
    dry_run = not write_mode
    root = REPO_ROOT
    changed = 0
    for path in root.rglob("*"):
        if any(part in IGNORE_DIRS for part in path.parts):
            continue
        if not path.is_file() or path.suffix not in TARGET_EXTENSIONS:
            continue
        if path.name in SKIP_FILES:
            continue
        if not path.resolve().is_relative_to(root.resolve()):
            sys.stderr.write(f"❌ Path escapes repository root: {path}\n")
            sys.exit(1)
        raw = path.read_bytes()
        had_bom = raw.startswith(b"\xef\xbb\xbf")
        body = raw[3:] if had_bom else raw
        try:
            text = body.decode("utf-8")
        except UnicodeDecodeError:
            print(f"SKIP non-UTF8: {path}")
            continue
        repaired = repair_text(text)
        if repaired == text and not had_bom:
            continue
        changed += 1
        print(f"{'WOULD FIX' if dry_run else 'FIXED'} {path} (bom={had_bom}, chars={sum(1 for a,b in zip(text,repaired) if a!=b)})")
        if dry_run:
            # show first few changes
            shown = 0
            for a, b in zip(text, repaired):
                if a != b and shown < 3:
                    print(f"    {a!r} -> {b!r}")
                    shown += 1
        else:
            path.write_bytes(repaired.encode("utf-8"))
    print(f"\n{'Would change' if dry_run else 'Changed'} {changed} file(s). "
          f"{'Re-run with --write to apply.' if dry_run else ''}")


if __name__ == "__main__":
    main()
