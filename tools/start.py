"""Select a lab or record a successful full verification in this checkout."""
import shutil
import subprocess
import sys

from catalog import PROGRESS, courses, current, folders


def progress(labs):
    return {lab.number for lab in labs if (PROGRESS / lab.number).is_file()}


def menu(labs):
    done = progress(labs)
    print("\n  IT WORKED YESTERDAY  ·  Recommended practice order")
    bar = ("#" * len(done)).ljust(len(labs), "-")
    print(f"  Progress  [{bar}]  {len(done)}/{len(labs)} completed\n")
    width = shutil.get_terminal_size().columns
    print(f"      ID   {'Lab':<26}  Level  Minutes" + ("  Tools" if width >= 90 else ""))
    next_lab = next((lab for lab in labs if lab.number not in done), None)
    labels = {"node": "Node 22+", "docker": "Docker", "compose": "Compose", "terraform": "Terraform"}
    for lab in labs:
        mark = "[x]" if lab.number in done else " > " if lab == next_lab else "[ ]"
        tools = ", ".join(labels.get(tool, tool) for tool in lab.tools)
        row = f"  {mark} {lab.number}  {lab.title:<26}  {lab.level:>3}/5  {lab.minutes:>7}"
        if width >= 90:
            print(f"{row}  {tools}")
        else:
            print(f"{row}\n           {tools}")
    if next_lab:
        print(f"\n  Suggested next: {next_lab.number}  {next_lab.title}")
    else:
        print("\n  All labs complete. Pick any lab to practice again.")


def complete():
    lab = current()
    print(f"\nLab {lab.number} completed!  {lab.title}")
    print("What caused the failure? What proved your fix? How would you catch a regression?")
    if lab.number == "007":
        print("Run make reset when finished to delete this lab's cluster.")
    elif "docker" in lab.tools:
        print("Run make down to stop this lab's containers.")
    elif lab.number in ("003", "008"):
        print("Close any foreground session as described in the lab guide.")
    try:
        PROGRESS.mkdir(parents=True, exist_ok=True)
        (PROGRESS / lab.number).touch()
    except OSError as error:
        print(f"Could not save local progress: {error}", file=sys.stderr)
    labs = courses()
    done = progress(labs) | {lab.number}
    print(f"Progress: {len(done)}/{len(labs)} completed")
    upcoming = next((item for item in labs if item.number not in done), None)
    if upcoming:
        print(f"Next: {upcoming.number}  {upcoming.title}  ·  Run make start here.")
    else:
        print(f"All {len(labs)} labs complete! Run make start to revisit any lab.")


def main():
    if sys.argv[1:] == ["complete"]:
        complete()
        return
    labs = courses()
    if not labs:
        sys.exit("No lab folders found.")
    menu(labs)
    if sys.argv[1:] == ["list"]:
        return
    choices = folders()
    while True:
        print("  Lab number (Enter to cancel): ", end="", flush=True)
        choice = sys.stdin.readline().strip()
        if not choice:
            return
        folder = choices.get(choice.zfill(3))
        if folder:
            break
        print("  Choose a number from the list.")
    print(f"\n  {folder}\n  Follow Setup and tests in README.md. Run make doctor to check your tools.", flush=True)
    editor = ["open", "-a", "Visual Studio Code"] if sys.platform == "darwin" else ["code", "--new-window"]
    try:
        subprocess.run([*editor, folder, folder / "README.md"], check=True)
    except (OSError, subprocess.CalledProcessError):
        sys.exit(f"Could not launch VS Code. Open this folder manually: {folder}")


if __name__ == "__main__":
    main()
