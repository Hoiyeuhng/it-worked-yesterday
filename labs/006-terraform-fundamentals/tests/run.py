"""Exercise independent local roots. All managed resources are terraform_data."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE.parents[1] / "tools"))
from report import summarize

REGIONS = {"east": 7, "west": 30, "central": 14}
ROOTS = {"learn": BASE / "learn", **{r: BASE / "exercise" / r for r in REGIONS}}
ENV = {k: v for k, v in os.environ.items() if not k.startswith("TF_")}
ENV["CHECKPOINT_DISABLE"] = "1"


def tf(root, *args):
    return subprocess.run(["terraform", *args], cwd=root, env=ENV, text=True,
                          stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=60)


def init(root):
    result = tf(root, "init", "-input=false", "-no-color")
    if result.returncode:
        sys.exit(result.stdout)


def deploy(name, verbose):
    root = ROOTS[name]
    init(root)
    for stage in ("validate", "plan", "apply"):
        args = [] if stage == "validate" else ["-input=false"]
        if stage == "apply":
            args.append("-auto-approve")
        result = tf(root, stage, "-no-color", *args)
        if verbose and (stage != "plan" or result.returncode):
            print(result.stdout)
        if result.returncode:
            return stage, result.stdout
    result = tf(root, "output", "-json")
    if result.returncode:
        sys.exit(result.stdout)
    values = {k: v["value"] for k, v in json.loads(result.stdout).items()}
    return "output", values


def check(name, mode):
    stage, values = deploy(name, mode == "up")
    expected = {"active": {"region": name, "days": REGIONS[name]}}
    if name == "central":
        expected["archive"] = {"region": "central-archive", "days": 180}
    ok = stage == "output" and values == expected
    if mode == "ci":
        # Verify the failure boundary so a tool error can't turn CI green.
        ok = {
            "east": stage == "validate" and "Error: Unsupported attribute" in str(values),
            "west": stage == "plan" and "Error: Invalid value for variable" in str(values),
            "central": stage == "output" and values == dict(expected, active=expected.get("archive")),
        }[name]
    status = "PASS" if ok else "FAIL"
    label = "starter behavior" if mode == "ci" else f"{REGIONS[name]}-day active snapshot"
    print(f"[{status}] {name} {label} ({stage})")
    if not ok:
        if stage == "output":
            print(f"  Observed {values}")
        elif mode != "up":
            print(f"  Run terraform -chdir=exercise/{name} {stage} for diagnostics.")
    return ok


def main():
    mode = sys.argv[1]
    target = sys.argv[2] if len(sys.argv) > 2 else ""
    if target and target not in REGIONS:
        sys.exit("Use TEST=east, west or central.")
    for root in ROOTS.values():
        if root.resolve() != root:
            sys.exit(f"Refusing linked directory: {root}")
    if mode == "reset":
        for root in ROOTS.values():
            for file in ("terraform.tfstate", "terraform.tfstate.backup"):
                (root / file).unlink(missing_ok=True)
            cache = root / ".terraform"
            if cache.exists():
                shutil.rmtree(cache)
        print("Removed only local state, state backups and .terraform caches in the four lab roots.")
        return
    if mode == "setup":
        for root in ROOTS.values():
            init(root)
            print(f"Initialized {root.relative_to(BASE)}")
        return
    if mode == "logs":
        for name, root in ROOTS.items():
            if (root / "terraform.tfstate").is_file():
                print(name, tf(root, "output", "-no-color").stdout)
        return
    if mode in ("learn", "ci"):
        stage, values = deploy("learn", True)
        if stage != "output":
            sys.exit("Example failed.")
        if mode == "learn":
            return
        if values != {"shipment": {"label": "mail-maps", "copies": 2}}:
            sys.exit("Example returned an unexpected shipment.")
        print("[PASS] Example produced a shipment")
    regions = [target] if target else REGIONS
    results = {name: check(name, mode) for name in regions}
    if mode == "test":
        summarize(results, REGIONS)
    if not all(results.values()):
        sys.exit(1)


if __name__ == "__main__":
    main()
