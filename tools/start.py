"""Select a lab and open its folder and guide in VS Code."""
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1] / "labs"
labs = {p.name[:3]: p for p in sorted(root.glob("[0-9][0-9][0-9]-*")) if p.is_dir()}
for number, folder in labs.items():
    print(f"  {number}  {folder.name[4:].replace('-', ' ')}")

if not labs or sys.argv[1:] == ["list"]:
    sys.exit()

print("Lab number (Enter to cancel): ", end="", flush=True)
choice = sys.stdin.readline().strip()
if not choice:
    sys.exit()
folder = labs.get(choice.zfill(3))
if folder is None:
    sys.exit("Choose a number from the list.")

editor = ["open", "-a", "Visual Studio Code"] if sys.platform == "darwin" else ["code", "--new-window"]
try:
    subprocess.run([*editor, folder, folder / "README.md"], check=True)
except (OSError, subprocess.CalledProcessError):
    sys.exit(f"Could not launch VS Code. Open this folder manually: {folder}")
