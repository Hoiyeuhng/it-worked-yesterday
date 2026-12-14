"""Operate on one disposable kind cluster, never the user's current context."""
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import tempfile
import time

BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE.parents[1] / "tools"))
from report import summarize

STATE = BASE / ".kind-lab"
OWNER = STATE / "owner.json"
IMAGE = "kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5"
APP = "busybox:1.37.0"
NS = "iwy-007"
SERVICES = {"bulletin": "Station open", "timetable": "Next train 10:15", "fares": "Single ticket 3"}
ENV = dict(os.environ, KIND_EXPERIMENTAL_PROVIDER="docker", KUBECONFIG=os.devnull)


def run(*args, capture=False, check=True, data=None):
    return subprocess.run(args, env=ENV, cwd=BASE, text=True, input=data, check=check,
                          stdout=subprocess.PIPE if capture else None,
                          stderr=subprocess.PIPE if capture and not check else None)


def output(*args):
    return run(*args, capture=True).stdout.strip()


def identity(name):
    return output("docker", "inspect", "--type", "container", "--format",
                  '{{.Id}} {{index .Config.Labels "io.x-k8s.kind.cluster"}}',
                  name + "-control-plane")


def local_docker():
    endpoint = ENV.get("DOCKER_HOST")
    if ENV.get("DOCKER_CONTEXT") or not endpoint:
        endpoint = output("docker", "context", "inspect", "--format",
                          '{{(index .Endpoints "docker").Host}}')
    if not endpoint.startswith("unix://"):
        sys.exit("Select a local Docker context with a Unix socket.")
    if STATE.is_symlink() or OWNER.is_symlink():
        sys.exit("Refusing linked lab state.")


def cluster(config, mode):
    local_docker()
    if not OWNER.exists():
        if mode not in ("setup", "ci"):
            sys.exit("Run make setup in this checkout first.")
        STATE.mkdir(mode=0o700, exist_ok=True)
        name = "iwy007-" + secrets.token_hex(8)
        run("kind", "create", "cluster", "--name", name, "--kubeconfig", config,
            "--image", IMAGE, "--wait", "180s")
        node, label = identity(name).split()
        if label != name:
            sys.exit("Unexpected kind cluster identity.")
        OWNER.write_text(json.dumps({"name": name, "id": node}))
    record = json.loads(OWNER.read_text())
    name = record["name"]
    if not re.fullmatch(r"iwy007-[a-f0-9]{16}", name) or identity(name) != record["id"] + " " + name:
        sys.exit("Cluster identity changed. Check your Docker context. No changes made.")
    if mode == "reset":
        run("kind", "delete", "cluster", "--name", name, "--kubeconfig", config)
        OWNER.unlink()
        print("Removed this checkout's kind cluster and ownership record. Source files preserved.")
        return
    config.write_text(output("kind", "get", "kubeconfig", "--name", name) + "\n")
    return ["kubectl", "--kubeconfig", str(config), "--context", "kind-" + name,
            "--namespace", NS], name


def prepare(k, name):
    run("docker", "exec", name + "-control-plane", "crictl", "pull", "docker.io/library/" + APP)
    manifest = output(*k, "create", "namespace", NS, "--dry-run=client", "-o", "yaml")
    run(*k, "apply", "-f", "-", data=manifest)
    run(*k, "apply", "-f", "tests/probe.yaml")
    run(*k, "wait", "--for=condition=Ready", "pod/probe", "--timeout=90s")


def fetch(k, host):
    result = run(*k, "exec", "probe", "--", "wget", "-T", "2", "-qO-", "http://" + host + "/",
                 capture=True, check=False)
    return result.stdout.strip() if result.returncode == 0 else None


def get(k, *args):
    return json.loads(output(*k, "get", *args, "-o", "json"))


def check(k, services, starter=False, report=False):
    run(*k, "wait", "--for=condition=Ready", "pod/probe", "--timeout=30s")
    pending = dict(services)
    deadline = time.monotonic() + (60 if starter else 15)
    while pending:
        for name, body in list(pending.items()):
            if starter:
                pods = get(k, "pods", "-l", "app=" + name)["items"]
                if len(pods) != 1:
                    continue
                pod = pods[0]["status"]
                if not pod.get("podIP") or fetch(k, pod["podIP"] + ":8080") != body:
                    continue
                ready = any(c["type"] == "Ready" and c["status"] == "True"
                            for c in pod.get("conditions", []))
                slices = get(k, "endpointslices", "-l", "kubernetes.io/service-name=" + name)
                endpoints = [ep for s in slices["items"] for ep in s.get("endpoints") or []]
                if (ready, len(endpoints)) != {"bulletin": (False, 1), "timetable": (True, 0),
                                              "fares": (True, 1)}[name]:
                    continue
                if fetch(k, "welcome") != "Hello rider" or fetch(k, name) is not None:
                    continue
            elif fetch(k, name) != body:
                continue
            print(f"[PASS] {name} " + ("starter behavior" if starter else "returns " + body))
            del pending[name]
        if not pending or time.monotonic() >= deadline:
            break
        time.sleep(2)
    for name, body in pending.items():
        print(f"[FAIL] {name} " + ("starter behavior" if starter else "should return " + body))
    if report:
        summarize({name: name not in pending for name in services}, SERVICES)
    return not pending


def drill(k, case):
    if case not in ("pending", "pull", "crash", "memory", "clear"):
        sys.exit("Use CASE=pending, pull, crash, memory or clear.")
    run(*k, "delete", "pod", "practice", "--ignore-not-found=true", "--wait=true")
    if case == "clear":
        return
    container = {"name": "practice", "image": APP, "imagePullPolicy": "Never",
                 "command": ["sleep", "600"],
                 "resources": {"limits": {"cpu": "100m", "memory": "32Mi"}}}
    spec = {"containers": [container], "automountServiceAccountToken": False, "terminationGracePeriodSeconds": 1}
    if case == "pending":
        spec["nodeSelector"] = {"iwy.example/zone": "test"}
    if case == "pull":
        container.update(image="127.0.0.1:1/practice:v1", imagePullPolicy="Always")
    if case == "crash":
        container["command"] = ["sh", "-c", "sleep 3 && echo 'missing station profile' >&2 && exit 1"]
    if case == "memory":
        container["command"] = ["awk", 'BEGIN {s="xxxxxxxxxxxxxxxx"; for(i=0;i<22;i++) s=s s; print length(s)}']
    manifest = {"apiVersion": "v1", "kind": "Pod", "metadata": {"name": "practice"}, "spec": spec}
    run(*k, "apply", "-f", "-", data=json.dumps(manifest))


def main(mode, args, config):
    if mode in ("reset", "down") and not OWNER.exists():
        print("No lab cluster is recorded in this checkout.")
        return
    if mode == "ci" and OWNER.exists():
        sys.exit("Use make ci only in a fresh checkout. Run make test for an existing cluster.")
    if mode == "reset":
        cluster(config, mode)
        return
    k, name = cluster(config, mode)
    if mode == "kubectl":
        sys.exit(run(*k, *args, check=False).returncode)
    elif mode == "down":
        run(*k, "delete", "namespace", NS, "--ignore-not-found=true", "--timeout=120s")
    elif mode == "drill":
        drill(k, args[0])
    elif mode == "logs":
        run(*k, "get", "pods,services,endpointslices", "-o", "wide")
        run(*k, "get", "events", "--sort-by=.metadata.creationTimestamp")
    elif mode == "test":
        target = args[0]
        if target and target not in SERVICES:
            sys.exit("Use TEST=bulletin, timetable or fares.")
        if not check(k, {target: SERVICES[target]} if target else SERVICES, report=True):
            sys.exit(1)
    else:
        if mode in ("setup", "ci"):
            prepare(k, name)
        if mode in ("learn", "ci"):
            run(*k, "apply", "-f", "learn/")
            run(*k, "rollout", "status", "deployment/welcome", "--timeout=90s")
            if not check(k, {"welcome": "Hello rider"}):
                sys.exit(1)
        if mode in ("up", "ci"):
            run(*k, "apply", "-f", "exercise/")
            if mode == "ci" and not check(k, SERVICES, starter=True):
                sys.exit(1)


if __name__ == "__main__":
    action = sys.argv[1]
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / "config"
        clean = action == "ci" and not OWNER.exists()
        try:
            main(action, sys.argv[2:], path)
        except subprocess.CalledProcessError as error:
            sys.exit(f"Command failed with status {error.returncode}: {error.cmd[0]}")
        except KeyboardInterrupt:
            sys.exit(130)
        finally:
            if clean and OWNER.exists():
                cluster(path, "reset")
