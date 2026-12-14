"""Shared learning path for the picker, setup checks and completion messages."""
from pathlib import Path
from typing import NamedTuple

ROOT = Path(__file__).resolve().parents[1]
PROGRESS = ROOT / ".iwy" / "completed"


class Lab(NamedTuple):
    number: str
    title: str
    level: str
    minutes: str
    tools: tuple


LEARNING_PATH = [
    Lab("001", "Node.js Fundamentals", "1", "20–30", ("node", "npm")),
    Lab("004", "Docker Fundamentals", "2", "25–35", ("node", "docker", "curl")),
    Lab("005", "Compose Networking", "2", "30–40", ("node", "docker", "compose", "curl")),
    Lab("002", "JavaScript Async", "2", "25–35", ("node",)),
    Lab("003", "TypeScript API", "2", "30–40", ("node", "npm", "curl")),
    Lab("006", "Terraform Fundamentals", "1–2", "25–35", ("terraform",)),
    Lab("008", "Application Reliability", "2–3", "30–45", ("node", "curl")),
    Lab("007", "Kubernetes Troubleshooting", "2", "30–40", ("docker", "kind", "kubectl", "curl")),
    Lab("009", "Debugging Challenge", "3", "60", ("node", "npm", "docker", "compose", "curl")),
]


def folders():
    return {p.name[:3]: p for p in sorted((ROOT / "labs").glob("[0-9][0-9][0-9]-*")) if p.is_dir()}


def courses():
    available = folders()
    labs = [lab for lab in LEARNING_PATH if lab.number in available]
    # Keep new lab folders accessible while their catalog entry is being written.
    for number in sorted(available.keys() - {lab.number for lab in labs}):
        title = available[number].name[4:].replace("-", " ").title()
        labs.append(Lab(number, title, "?", "?", ()))
    return labs


def current():
    folder = Path.cwd()
    if folder.parent != ROOT / "labs" or folder not in folders().values():
        raise SystemExit("Run this command from a lab folder.")
    return next(lab for lab in courses() if lab.number == folder.name[:3])
