# 004 · Docker fundamentals

2/5 · 25–35 minutes

A transit operator moved its dispatch board to a container. The release built and the process is running, but staff cannot use the board. Practice separating what was **built**, what was **started** and what a **client can reach**.

Use a local Linux container engine, Docker CLI, Node.js 22+ on the host for the checks, Make and curl. The image supports arm64 and amd64. Reserve loopback ports 18404 and 18414. Run commands in this lab directory. The first build needs internet access. No npm packages are required.

## TL;DR

- **Learn** Distinguish what an image contains, what a container runs and what a client can reach.
- **Do** Bring a transit dispatch board online for station staff.
- **Test** Check host access, station identity and the ordered departure schedule.

## Setup and tests

```sh
make setup
make learn
make up
make test
```

The first checks should expose the incident. After editing `exercise/`, run `make up` to rebuild, then `make verify`. Finish with `make down`.

## Learn with a museum notice board

An image contains filesystem snapshots and defaults. A running container adds a writable layer, its own process tree and network namespace. Removing it discards that layer. A named volume is managed separately by Docker. A bind mount exposes a particular host path and hides the original contents at its target.

Read `learn/Dockerfile` alongside `learn/server.mjs`. Trace one visit from the host socket to a JSON reply.

```text
curl → 127.0.0.1:18414 → container:8080 → Node → /app/note.txt (loaded at boot)
                                             ↳ /state/count (volume)
```

- In `docker build -t name learn`, the last argument is the build context. `FROM` selects a base image. `WORKDIR` sets the destination for relative paths and the process working directory. `COPY` reads from the context, subject to `.dockerignore`. `RUN` executes during build.
- BuildKit can reuse unchanged layers. Changing a copied input invalidates that step and dependent steps. Repeat a build and look for `CACHED`. Rebuilding a tag does not replace a running container.
- `ENTRYPOINT` sets the executable and fixed arguments. Here `CMD` supplies a default file argument, replaced by arguments after the image tag. With no explicit entrypoint, `CMD` can supply the entire command. The main process controls the container lifetime.
- `ENV` provides defaults. A run-time `--env` overrides a value for that container. `EXPOSE` documents a port. `--publish hostIP:hostPort:containerPort` forwards traffic. A process listening only on its own loopback will reject requests forwarded to its network interface.

```sh
make setup
make learn
curl -sS http://127.0.0.1:18414/
docker logs iwy004-notice
docker exec iwy004-notice cat /state/count
docker inspect -f '{{json .Mounts}}' iwy004-notice
make learn TEAM=Gallery
curl -sS http://127.0.0.1:18414/
```

The smoke check visits twice. On a new volume your first curl returns `{"team":"Museum","note":"Doors open at 10.","count":3}`. Logs show `visit 3`. Recreating changes the team and keeps counting.

Try the raw commands below after `make down`. The volume already exists. The separate read-only bind mount supplies an alternate file path. Use Ctrl-C in the foreground terminal to stop the container and free port 18414. The `--init` flag runs a small init process as PID 1 and forwards the interrupt to Node.

```sh
docker build --label iwy.lab=004 -t iwy004-notice:local learn
docker run --rm --init --publish 127.0.0.1:18414:8080 --env TEAM=Archive \
  --mount type=volume,src=iwy004-visits,dst=/state \
  --mount "type=bind,src=$PWD/learn/note.txt,dst=/input.txt,readonly" \
  iwy004-notice:local /input.txt
```

To see an actual startup failure, run `docker run --rm iwy004-notice:local /absent`, then `echo $?` immediately. Find the first application frame beneath `ENOENT`. The image built, but Node exited before listening. A zero exit is normal for a finished batch job. Docker CLI exit 125 usually means the engine could not start the container, 126 means the command could not run and 127 means it was not found.

## Investigate the dispatch board

```text
Station browser → 127.0.0.1:18404 → dispatch HTTP process → packaged timetable
```

The station reports a connection failure. Operators testing from inside also report the wrong site and no timetable. The contract requires all three endpoints on the **same** host origin.

| Check | Request | Expected HTTP 200 result |
| --- | --- | --- |
| access | GET /health | `{"status":"ok"}` |
| site | GET /site | Depot `Riverside` |
| schedule | GET /departures | R7 at 08:30 and R9 at 09:15, in order |

```sh
make up
make test
curl -i http://127.0.0.1:18404/health
docker ps -a --filter name=iwy004-dispatch
make logs
```

`make up` replaces this lab's dispatch container. Its raw build and launch commands are `docker build --label iwy.lab=004 -t iwy004-dispatch:local exercise` and `sh exercise/run.sh`. Read the launch script. The host check and two in-container requests are independent so you can investigate in any order. A failing check exits nonzero.

| Observation | Next experiment |
| --- | --- |
| No image produced | Read the first failed build instruction and compare its paths with the context. |
| Process exited | Run `docker inspect -f '{{json .State}}' iwy004-dispatch` and `docker logs iwy004-dispatch`. |
| Process up, connection fails | Compare `docker port iwy004-dispatch` with the listener log. Try `docker exec iwy004-dispatch node -e "fetch('http://127.0.0.1:8080/health').then(r=>console.log(r.status))"`. |
| HTTP error or wrong data | Trace one request. Notice which files and configuration the running process actually sees. |

Before editing, predict one observation that would reject your hypothesis. Choose an unobserved boundary and add one diagnostic, such as `console.log({ path: req.url, cwd: process.cwd() })` for these public paths or `console.log({ port, type: typeof port })` before listening. For a rejected file read, follow the stack to the first relevant application frame. Log a safe field instead of dumping the environment. Rebuild and recreate with `make up` after each change.

```sh
make test TEST=site    # or access, schedule
make verify            # all checks
curl -i http://127.0.0.1:18404/departures
make down
```

Only change files in `exercise/`. Keep the board configurable and package its timetable so it can run independently of the source directory. Explain which layer caused each symptom and which regression check you would keep.

## Hints and cleanup

Read one file at a time. `hints/issue-01/` covers access, `issue-02/` covers site and `issue-03/` covers schedule. Start with `cat hints/issue-01/hint-1.md`, then open levels 2 and 3 only as needed.

`make down` removes the two lab containers and preserves the counter and your edits. `make reset` also deletes the `iwy004-visits` volume and local notice/dispatch image tags. Both commands target lab-labeled resources. Use one checkout at a time on this engine.
