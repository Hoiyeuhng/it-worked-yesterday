"""Validate the learner-facing layout on baseline, single-lab and merged branches."""
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
for file in ("README.md", "Makefile", "labs/Makefile", "tools/start.py", "CONTRIBUTING.md",
             "docs/learning-path.md", "docs/prerequisites.md", "docs/debugging-methodology.md"):
    if not (root / file).read_text().strip():
        raise SystemExit(f"Empty file: {file}")

labs = sorted((root / "labs").glob("[0-9]*"))
for lab in [root / "templates/exercise", *labs]:
    for name in ("README.md", "Makefile", "learn", "exercise", "tests"):
        if not (lab / name).exists():
            raise SystemExit(f"Missing {lab.name}/{name}")
    issues = sorted((lab / "hints").glob("issue-*"))
    if lab in labs:
        low, high = (8, 12) if lab.name.startswith("009-") else (2, 3)
        if not low <= len(issues) <= high:
            raise SystemExit(f"Unexpected hint count in {lab.name}")
    for number, issue in enumerate(issues, 1):
        if issue.name != f"issue-{number:02}":
            raise SystemExit(f"Hint sequence gap in {lab.name}")
        for level in range(1, 4):
            if not (issue / f"hint-{level}.md").read_text().strip():
                raise SystemExit(f"Empty hint in {issue}")
    for path in lab.rglob("*"):
        if "node_modules" in path.parts:
            continue
        if path.name in {"fix.patch", "solution.patch", "solutions"}:
            raise SystemExit(f"Remove answer material from {lab.name}")
        if path.is_file() and path.suffix in {".js", ".mjs", ".ts", ".tf", ".yaml", ".py"}:
            if re.search(r"BUG HERE|TODO: fix this bug|intentionally broken", path.read_text(), re.I):
                raise SystemExit(f"Remove answer marker from {path}")
print(f"Project layout and {len(labs)} lab(s) checked")
