"""Check the public documentation using only the Python standard library."""

import re
from pathlib import Path
from urllib.parse import unquote, urlsplit

root = Path(__file__).resolve().parents[1]
errors = []
for name, translation in [
    ("README.md", "README.zh-CN.md"),
    ("README.zh-CN.md", "README.md"),
    ("AGENTS.md", None),
]:
    text = (root / name).read_text(encoding="utf-8")
    links = set()
    fence = None
    for number, line in enumerate(text.splitlines(), 1):
        if fence:
            if line.strip().rstrip(fence[0]) == "" and len(line.strip()) >= len(fence):
                fence = None
            continue
        match = re.match(r"^ {0,3}(`{3,}|~{3,})", line)
        if match:
            fence = match[1]
            continue
        for url in re.findall(r"\]\(([^\s)]+)", line):
            target = urlsplit(url)
            if target.scheme or target.netloc or not target.path:
                continue
            path = (root / unquote(target.path).lstrip("/")).resolve()
            if not path.is_relative_to(root) or not path.exists():
                errors.append(f"{name}:{number}: missing local target {url}")
            links.add(path)
    if fence:
        errors.append(f"{name}: unclosed code fence")
    if translation and root / translation not in links:
        errors.append(f"{name}: missing link to {translation}")

if errors:
    raise SystemExit("\n".join(errors))
