# Check your workstation

Start small. All exercises use Git, a POSIX shell, Make and a terminal. The commands assume macOS (including Apple Silicon) or Linux. Use the native architecture. On macOS the command line developer tools provide Git and Make. Python 3.9+, curl and Node.js 22 or later with npm cover the local checks. Use an active Node LTS release when possible.

```sh
git --version
make --version
python3 --version
node --version
npm --version
curl --version
```

| Lab | Additional tools | Check before starting |
| --- | --- | --- |
| 001–003, 008 | Local Node runtime | `node -p 'process.arch'` |
| 004, 005, 009 | Docker Engine, Compose v2 or newer for multi-service labs | `docker info` and `docker compose version` |
| 006 | Terraform CLI with built-in terraform_data (1.5+ (before 2.0)) | `terraform version` |
| 007 | Docker, kind, kubectl | `kind version` and `kubectl version --client` |

The first npm install or image pull may need internet access. Use the lockfiles. Keep project dependencies local. A working Docker client alone does not start an engine. On macOS, start your preferred Linux VM and check `docker context show`. On Linux, verify that your account can talk to the designated local Docker socket. Do not run these exercises against a remote container host. Reserve several GB for image layers and additional memory for kind. Lab 007 uses its own cluster credentials. No cloud accounts, API keys or existing Kubernetes clusters are needed.

Each README lists ports and data lifetime. If a port is busy, identify its owner with `lsof -nP -iTCP:PORT -sTCP:LISTEN` before deciding what to change. Use example data only. Keep private configuration outside the exercise directory. All nine labs run from one checkout. You can work through them without the GitHub CLI.
