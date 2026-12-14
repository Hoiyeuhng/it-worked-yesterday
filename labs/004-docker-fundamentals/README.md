# 004 · Docker fundamentals

2/5 · 25–35 minutes · Docker, Node.js 22+, Make, curl

The transit dispatch board built successfully and its process is running. Station staff still cannot use it. Trace a request from the station browser to the timetable inside the image.

## TL;DR

- **Learn** Distinguish what an image contains, what a container runs and what a client can reach.
- **Do** Bring a transit dispatch board online for station staff.
- **Test** Check host access, station identity and the ordered departure schedule.

## Setup and tests

- **Engine** — Use a local Docker engine running Linux containers and the Docker CLI. The first build needs internet access. No npm install is needed.
- **Ports** — Reserve `127.0.0.1:18414` for the museum and `127.0.0.1:18404` for dispatch.
- **Workspace** — Run commands from this lab directory. Use one checkout per engine. Both arm64 and amd64 are supported.

```sh
make setup
make learn
make up
make test
```

1. Expect the museum check to pass. Both containers run in the background.
2. Record the three dispatch failures. The server should still respond inside the container.
3. After each edit in `exercise/`, run `make up` to rebuild and recreate dispatch. Finish with `make verify` and `make down`.

## Learn with a museum notice board

### 1. Follow one visit

After `make learn`, compare the response with the log and the saved counter.

```sh
curl -sS http://127.0.0.1:18414/
docker logs iwy004-notice
docker exec iwy004-notice cat /state/count
docker inspect -f '{{json .Mounts}}' iwy004-notice
```

On a fresh volume, `make learn` has already visited twice. Your first request returns `{"team":"Museum","note":"Doors open at 10.","count":3}`. Look for `visit 3` in the log.

### 2. Change the team

Predict which fields will survive container replacement.

```sh
make learn TEAM=Gallery
curl -sS http://127.0.0.1:18414/
```

The team changes to `Gallery`. The count keeps increasing because Docker manages the named volume separately from the container's writable layer.

### 3. Run the image in the foreground

Stop both background containers first. Reuse the counter volume and mount a host file read-only at a new path.

```sh
make down
docker build --label iwy.lab=004 -t iwy004-notice:local learn
docker run --rm --init --publish 127.0.0.1:18414:8080 --env TEAM=Archive \
  --mount type=volume,src=iwy004-visits,dst=/state \
  --mount "type=bind,src=$PWD/learn/note.txt,dst=/input.txt,readonly" \
  iwy004-notice:local /input.txt
```

Repeat the curl in a second terminal. Expect `Archive`. **Press Ctrl-C in the foreground terminal** to free port 18414. The `--init` process runs as PID 1 and forwards the interrupt to Node.

### 4. Compare a startup failure

```sh
docker run --rm iwy004-notice:local /absent
echo $?
```

Find the first application frame beneath `ENOENT`. Node exited before listening. A completed batch job can exit with 0. Docker reserves 125 for a Docker error, 126 for a command that cannot run and 127 for a missing command.

### How the image becomes a running service

Trace [the Dockerfile](learn/Dockerfile) and [the server](learn/server.mjs) from build to request.

| Boundary | What to inspect |
| --- | --- |
| Build context | The final `learn` argument supplies files to `COPY`, subject to `.dockerignore`. |
| Image layers | `FROM` selects the base. `RUN` executes during the build. Look for `CACHED` on repeat builds. Changing a copied file invalidates that layer and dependent layers. |
| Working directory | `WORKDIR` anchors relative destinations and sets the process directory. |
| Startup | `ENTRYPOINT` fixes the command here. The argument after the image tag replaces `CMD`. Without an entrypoint, `CMD` can supply the entire command. |
| Settings | `--env` overrides the image's `ENV` default for that container. |
| Networking | `EXPOSE` documents a port. `--publish` forwards host traffic. A listener bound only to container loopback cannot accept that forwarded traffic. |
| Files | Removing a container discards its writable layer. A bind mount hides any existing file at the mount target. |

## Investigate the dispatch board

### 1. Reproduce the incident

```sh
make up
make test
curl -i http://127.0.0.1:18404/health
docker ps -a --filter name=iwy004-dispatch
make logs
```

`make up` replaces the dispatch container using `docker build --label iwy.lab=004 -t iwy004-dispatch:local exercise` and `sh exercise/run.sh`. Rebuilding the image alone leaves a running container unchanged.

All three requests must return HTTP 200 from `http://127.0.0.1:18404`. The tests probe the last two inside the container so you can investigate them independently.

| Hint | Check | Request | Expected result |
| --- | --- | --- | --- |
| [01](hints/issue-01/hint-1.md) | `access` | GET /health | `{"status":"ok"}` |
| [02](hints/issue-02/hint-1.md) | `site` | GET /site | Depot `Riverside` |
| [03](hints/issue-03/hint-1.md) | `schedule` | GET /departures | R7 at 08:30 and R9 at 09:15, in order |

### 2. Choose one experiment

| Observation | Next experiment |
| --- | --- |
| Build failed | Compare the first failing instruction with the build context. |
| Process exited | Run `docker inspect -f '{{json .State}}' iwy004-dispatch` and `make logs`. |
| Process running, connection fails | Compare `docker port iwy004-dispatch` with the listener log. Try the internal request below. |
| HTTP error or wrong data | Trace the files and settings visible to the running process. |

```sh
docker exec iwy004-dispatch node -e "fetch('http://127.0.0.1:8080/health').then(r=>console.log(r.status))"
```

Predict what would disprove your hypothesis. For these public paths, try `console.log({ path: req.url, cwd: process.cwd() })` in the handler. For a failed read, follow the stack to the first application frame. Avoid logging the full environment.

**Hints.** Select an issue number in the table to open the first hint. Try one experiment before reading the next hint in the same directory.

### 3. Verify and clean up

Keep the board configurable. Package its timetable so it can run independently of the source directory.

```sh
make up
make test TEST=site    # or access, schedule
make verify
curl -i http://127.0.0.1:18404/site
curl -i http://127.0.0.1:18404/departures
make down
```

- `make down` removes the two named lab containers and preserves the counter and your edits.
- `make reset` also **deletes the `iwy004-visits` volume and both local image tags**. Both commands target lab-labeled resources.

Which observation identified each faulty layer? Which check would catch the same regression?
