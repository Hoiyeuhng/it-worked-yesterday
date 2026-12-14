# Check your workstation

Use macOS (including Apple Silicon) or Linux with a POSIX shell, Git, Make and Python 3.9+ for the shared lab commands. On macOS, the command line developer tools provide Git and Make. Install the tools for the lab you want to try first.

## Open a lab

Run `make start` from the repository root or any lab directory to open a lab in VS Code. On Linux, check that `code` is on your PATH. You can also open a folder from the [catalog](../README.md#practice-order) directly.

## Check the tools for your lab

Run `make doctor` in your lab directory to check the installed tools before setup. It prints all detected problems in one pass. Fix any failures and rerun `make setup`, which checks again before installing packages or starting services.

| Labs | Tools | Quick checks |
| --- | --- | --- |
| 001–003, 008 | Node.js 22+, npm 10+ for 001 and 003, curl for 003 and 008 | `node --version`, `npm --version`, `curl --version` |
| 004 | Node.js 22+, Docker, curl | `node --version`, `docker info` |
| 005 | Node.js 22+, Docker, Compose v2.24+, curl | `node --version`, `docker compose version` |
| 006 | Terraform 1.5 or later in the 1.x series | `python3 --version`, `terraform version` |
| 007 | Docker, kind v0.33.0, kubectl v1.36–1.38 and curl | `docker info`, `kind version`, `kubectl version --client` |
| 009 | Node.js 22+, npm 10+, Docker, Compose v2+ with `--wait` and `--wait-timeout`, curl | `docker compose up --help`, `node --version`, `npm --version` |

Use the supplied lockfiles and keep dependencies local. The first npm install or image pull may need internet access.

## Before starting containers

1. Start a **local** Linux container engine. On macOS, start your Linux VM. On Linux, check access to the local Docker socket.
2. Check `docker context show` and `docker info` before running the lab. Never run the exercises against a remote host.
3. Reserve several GB for images and additional memory for kind. Lab 007 creates its own local cluster and credentials.
4. Check the ports listed in the lab README. If a port is busy, replace `PORT` in `lsof -nP -iTCP:PORT -sTCP:LISTEN` with the port number to identify its owner.

Keep private configuration out of the exercise. The labs use example data and need no cloud accounts, API keys or existing Kubernetes clusters.
