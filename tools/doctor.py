"""Check the selected lab's tools before installing packages or starting services."""
import os
import re
import shutil
import subprocess
import sys

from catalog import current


def output(*args):
    env = None
    if args[0] == "terraform":
        env = {k: v for k, v in os.environ.items() if not k.startswith("TF_")}
        env["CHECKPOINT_DISABLE"] = "1"
    try:
        result = subprocess.run(args, capture_output=True, text=True, timeout=15, env=env)
    except (OSError, subprocess.TimeoutExpired) as error:
        raise ValueError(str(error)) from error
    if result.returncode:
        reason = result.stderr.strip() or result.stdout.strip()
        raise ValueError(reason.splitlines()[-1] if reason else "command failed")
    return result.stdout.strip()


def check(tool, number):
    executable = "docker" if tool == "compose" else tool
    if not shutil.which(executable):
        raise ValueError(f"Install {executable} and make sure it is on PATH.")
    if tool == "docker":
        endpoint = os.environ.get("DOCKER_HOST")
        if os.environ.get("DOCKER_CONTEXT") or not endpoint:
            endpoint = output("docker", "context", "inspect", "--format",
                              '{{(index .Endpoints "docker").Host}}')
        if not endpoint.startswith("unix://"):
            raise ValueError("Select a local Docker context with a Unix socket before starting the lab.")
        try:
            version = output("docker", "version", "--format", "{{.Server.Version}}")
        except ValueError as error:
            raise ValueError("Cannot reach Docker. Start the local engine and run docker info.") from error
        return f"Docker Engine {version}"
    if tool == "curl":
        return "curl"

    # Compare major and minor together, including Compose versions newer than v2.
    requirements = {
        "node": (("node", "--version"), (22, 0), None, "Node.js 22+"),
        "npm": (("npm", "--version"), (10, 0), None, "npm 10+"),
        "terraform": (("terraform", "version"), (1, 5), (2, 0), "Terraform 1.5–1.x"),
        "kind": (("kind", "version"), (0, 33), (0, 34), "kind v0.33"),
        "kubectl": (("kubectl", "version", "--client"), (1, 36), (1, 39), "kubectl v1.36–1.38"),
        "compose": (("docker", "compose", "version", "--short"), (2, 24) if number == "005" else (2, 0),
                    None, "Compose v2.24+" if number == "005" else "Compose v2+"),
    }
    command, minimum, maximum, required = requirements[tool]
    try:
        version = output(*command)
    except ValueError as error:
        raise ValueError(f"Check {required} with {' '.join(command)}. {error}") from error
    match = re.search(r"(\d+)\.(\d+)(?:\.\d+)?", version)
    if not match:
        raise ValueError(f"Check {' '.join(command)}. Expected {required}.")
    found = int(match[1]), int(match[2])
    if found < minimum or (maximum and found >= maximum):
        raise ValueError(f"Found {match[0]}. Switch to {required} and retry make setup.")
    if tool == "compose":
        help_text = output("docker", "compose", "up", "--help")
        if "--wait-timeout" not in help_text or not re.search(r"--wait\s", help_text):
            raise ValueError("Update Docker Compose to a version with --wait and --wait-timeout.")
    return f"{tool} {match[0]}"


def main():
    lab = current()
    print(f"Checking prerequisites for Lab {lab.number}...")
    failed = False
    for tool in lab.tools:
        try:
            print("[PASS]", check(tool, lab.number))
        except ValueError as error:
            print(f"[FAIL] {tool} — {error}")
            failed = True
    if failed:
        sys.exit("Fix the prerequisites above before starting this lab. See ../../docs/prerequisites.md.")


if __name__ == "__main__":
    main()
