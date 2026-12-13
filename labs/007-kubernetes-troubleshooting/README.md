# 007 · Kubernetes troubleshooting

2/5 · 30–40 minutes · Docker, kind v0.33.0, kubectl v1.36–1.38, Python 3.9+, Make, curl

A station display calls three HTTP services. The rollout created the objects, yet the board is blank. Restore each response and prove the display can fetch it.

## TL;DR

- **Learn** Trace a request from a Service through its ready endpoints to a Pod.
- **Do** Repair three routes in a dedicated local kind cluster.
- **Test** Request the bulletin, timetable and fares from the same in-cluster client.

## Setup and tests

Use a local Linux Docker engine with a Unix socket. Allow several minutes for the first download of the Kubernetes v1.37.0 node image (arm64 or amd64) and BusyBox 1.37.0.

Run these commands from this lab directory. Use `./k` for every kubectl command. Keep the same Docker context and leave `.kind-lab/owner.json` in place until reset.

```sh
make setup
make learn
make up
make test
```

1. Expect `make learn` to return a passing check for the welcome service.
2. Expect the first `make test` to fail for all three station services.
3. After each edit in `exercise/`, run `make up` to apply it. Finish with `make verify`.
4. Run `make reset` before discarding this checkout to delete its lab cluster.

## Trace a working request

### 1. Call the welcome service from the display

`make setup` creates a randomly named kind cluster, the `iwy-007` namespace and a client Pod called `probe`. Use that client to check the welcome service deployed by `make learn`.

```sh
./k exec probe -- wget -T 2 -qO- http://welcome/
./k get deployments,pods,services -o wide
./k get endpointslices -l kubernetes.io/service-name=welcome -o yaml
./k describe deployment welcome
./k logs deployment/welcome --tail=12
```

Expect `Hello rider`. Match the Pod IP to an address in the EndpointSlice. Compare the Service port and the port where the process listens.

```text
probe → DNS lookup → Service :80 → ready Pod IP :8080 → HTTP listener
                         ↑
               EndpointSlice lists addresses, ports and readiness
```

### 2. Compare a direct connection

In terminal A, start forwarding to one Pod. Leave this command running.

```sh
./k port-forward deployment/welcome 18087:8080
```

In terminal B, run `curl -i http://127.0.0.1:18087/`. Expect HTTP 200 and `Hello rider`. Stop the forward with Ctrl-C in A. Forwarding bypasses Service routing, so repeat the request from `probe` when checking a repair.

### 3. Change the replica count

1. In `learn/welcome.yaml`, change `replicas` to 2. Run `make learn`.
2. Once both Pods are Ready, repeat the EndpointSlice query and count the addresses.
3. Restore 1 and run `make learn` again.
4. To watch a restart, run `./k rollout restart deployment/welcome`, then `./k rollout status deployment/welcome`.

## Restore the departure board

Each manifest in `exercise/` defines a Deployment and a Service. Investigate one row at a time.

| Issue · test ID | In-cluster URL | Required body |
| --- | --- | --- |
| [01](hints/issue-01/hint-1.md) · bulletin | `http://bulletin/` | `Station open` |
| [02](hints/issue-02/hint-1.md) · timetable | `http://timetable/` | `Next train 10:15` |
| [03](hints/issue-03/hint-1.md) · fares | `http://fares/` | `Single ticket 3` |

```sh
make logs
./k get pods --show-labels
./k get services,endpointslices -o wide
./k exec probe -- wget -T 2 -O- http://bulletin/
```

1. Repeat the request with each service name. Record the first difference from the working path.
2. Compare a request inside the serving Pod, one from `probe` to the Pod IP and one through the Service. What does each establish?
3. Choose a field, event or log line that could disprove your hypothesis. For example, run `./k logs deployment/fares --tail=10`. Check time and path to distinguish your request from health probes.

**Hints.** Select an issue number in the table to open the first hint. Try one experiment before reading the next hint in the same directory.

## Verify and clean up

1. Edit the manifests so the repair survives recreation. Keep the health checks meaningful.
2. Run `make up` and let Kubernetes reconcile the objects. Run `make test TEST=bulletin`, substituting `timetable` or `fares` as needed.
3. Run `make verify`. It requests each URL from `probe` and retries briefly while endpoints converge. Recheck `http://welcome/` from the same client.

| Command | Effect |
| --- | --- |
| `make down` | Deletes the lab namespace and any manual changes there. Keeps the cluster. Restart with `make setup`, `make learn`, then `make up`. |
| `make reset` | **Deletes this checkout's entire lab cluster and ownership record.** Preserves source edits and downloaded images. |

If ownership checks fail, return to the original Docker context and inspect `kind get clusters` without deleting anything.

## Reference

### How Kubernetes routes a request

- **Deployment** — A ReplicaSet maintains the desired number of Pods. The scheduler uses resource requests and constraints to place each Pod. The kubelet pulls images, mounts configuration and starts containers.
- **Service** — Its DNS name is stable within the namespace. The selector matches Pod labels. The EndpointSlice controller records matching addresses, ports and readiness. Normal traffic uses ready endpoints.
- **Ports** — Clients call the Service `port`. The `targetPort` identifies a backend port by number or name. Declaring `containerPort` cannot make a process listen.
- **Configuration** — In `learn/welcome.yaml`, a ConfigMap supplies files under `/www`. Mounted files can update later. A Secret provides a dummy key through an environment variable captured at startup. Base64 alone provides no confidentiality. Never print Secret contents, full environments or kubeconfigs.

### Running and Ready

Running describes the Pod phase. Ready describes eligibility for normal Service traffic.

| Probe | What a failure means |
| --- | --- |
| Startup | Other probes wait for initialization. Repeated failure can restart the container. |
| Readiness | The Pod loses traffic eligibility. The process can keep running. |
| Liveness | Repeated failure can restart the container. Avoid coupling this check to a remote dependency. |

### Optional Pod lifecycle drills

Before cleanup, pick one case. Each command replaces only the dedicated `practice` Pod. CPU limits can throttle work. A memory limit can lead to termination.

| Command | What to look for |
| --- | --- |
| `make drill CASE=pending` | Pending and a FailedScheduling event. Compare placement constraints with available nodes. |
| `make drill CASE=pull` | ErrImagePull followed by ImagePullBackOff. Check the registry and tag in Events. The drill uses a closed loopback port. |
| `make drill CASE=crash` | Rising restart count, previous stderr and exit code, then CrashLoopBackOff. |
| `make drill CASE=memory` | OOMKilled in Last State. A bounded expansion targets 64 MiB under a 32 MiB limit. Exit 137 alone is inconclusive. |

Run `./k get pod practice -w` and stop watching with Ctrl-C. Inspect the evidence before clearing the drill.

```sh
./k describe pod practice
./k get events --sort-by=.metadata.creationTimestamp
./k logs practice
./k logs practice --previous
make drill CASE=clear
```

Backoff can take several restarts to appear. If the kubelet shows `Error`, compare BackOff events and restart counts. A Pod that never started has no previous logs. If earlier logs have expired, use Last State and Events.

### How the helper isolates this lab

- **Setup** runs `kind create cluster --name NAME --image IMAGE --kubeconfig FILE`, loads BusyBox through the node runtime and applies `tests/probe.yaml`.
- **Access** checks the local Docker endpoint, cluster label and control-plane container ID. The wrapper obtains a fresh temporary config with `kind get kubeconfig --name NAME` and ignores your default kubeconfig.
- **Commands** use generated values for NAME and FILE. For example, `./k get pods` runs `kubectl --kubeconfig FILE --context kind-NAME --namespace iwy-007 get pods`. The deployment commands are `./k apply -f learn/` and `./k apply -f exercise/`.
- **Reset** runs `kind delete cluster` with the recorded name and isolated config.
