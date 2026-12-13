# 005 · Docker Compose and networking

2/5 · 30–40 minutes

The theatre's ticket counter and occupancy report share a database. Both processes start. Operators still cannot see which seats are free, and the dashboard says the API is healthy during a database outage. Your goal is to trace a request **from the caller's network namespace** and test readiness under failure.

Use Docker with Linux containers and Compose v2.24+ or newer, Node.js 22+ on the host, Make and curl. Reserve loopback ports 18505, 18506, 18515 and 18532. Internet access is needed for the first build. The images run on arm64 and amd64. All data and credentials are local disposable fixtures. Run one copy of the lab per engine. Start in this directory.

## TL;DR

- **Learn** Trace requests between Compose services and distinguish liveness from readiness.
- **Do** Restore a theatre seating API and occupancy report backed by PostgreSQL.
- **Test** Check seat availability, the shared count and recovery after a database outage.

## Setup and tests

```sh
make setup
make learn
make up
make test
```

The full test briefly restarts the lab database. After editing `exercise/`, run `make up` and `make verify`. Finish with `make down` to stop both stacks and keep the data.

## Learn with a library shelf

```text
Host :18515 → api:8080 → db:5432 → records volume
                 live       ready for SQL
```

Read these files in `learn/` before running them.

| File | What to trace |
| --- | --- |
| compose.yaml | Services, environment, port publication, startup dependencies and storage |
| Dockerfile, package*.json | A locked install of the PostgreSQL client inside the image |
| seed.sql | The PostgreSQL image runs this only when initializing a new data directory |
| server.mjs | A pool reuses connections. Each awaited query finishes before its result is read. |

Compose creates a network for a project. Each service name gets a DNS record there. Like a Kubernetes Service name, it lets clients avoid hardcoded addresses. The underlying routing and readiness rules differ. A Compose health check records a status and can gate startup. It does not automatically remove an unhealthy instance from DNS or stop forwarding a published port.

`localhost` belongs to the process's own network namespace. The host reaches a published host port. Containers on the project network use a service name and its listening port, even when no port is exposed to the host. A mapping like `127.0.0.1:18515:8080` connects those two address spaces.

Compose evaluates `${IWY005_SHELF:-History}` from the shell or a local `.env` before creating containers. `environment` passes the resulting value to Node. Inspect the rendered configuration and compare it with what the running process sees. Keep real credentials out of logs, screenshots and shared config output.

```sh
make setup
make learn
curl -sS http://127.0.0.1:18515/visits
curl -sS -X POST http://127.0.0.1:18515/visits
IWY005_SHELF=Community make learn
```

A new database starts at zero. Each `make learn` verifies one extra visit. Expect `{"shelf":"History","visits":1}` after the first smoke check. The POST increments the count. Recreating the API changes the shelf while the volume keeps the visits.

Practice the underlying CLI in the **learn directory**. Use a second terminal for requests when running `docker compose up --build` in the foreground. The detached equivalent below waits for healthy services.

```sh
cd learn
docker compose config
docker compose up -d --build --wait
docker compose ps -a
docker compose logs --tail 20 api db
docker compose exec api node -e "require('node:dns').lookup('db', console.log)"
docker compose exec db psql -U visitor -d venue -c 'SELECT count(*) FROM visits'
docker compose run --rm --no-deps api node -p 'process.env.PGHOST'
```

`exec` runs inside an existing container. `run` creates a fresh one-off container and does not publish the service's host ports by default. The DNS lookup should report an address on the project network. The SQL count and HTTP count should match. A new `up` without the shell override restores the default shelf.

### Observe a real outage

`depends_on` in short form orders startup. With `condition: service_healthy`, Compose waits for the database health check before starting the API. PostgreSQL's `pg_isready` checks whether the server accepts connections. The application still needs its own working credentials, database and schema. After startup, a dependency can disappear. Check both endpoints and allow several probe intervals for health status to change.

```sh
docker compose stop db
curl -i http://127.0.0.1:18515/live
curl -i http://127.0.0.1:18515/ready
docker compose ps -a
docker compose logs --tail 15 api
docker compose up -d --wait
curl -i http://127.0.0.1:18515/ready
docker compose down
cd ..
```

Expect 200 for liveness, 503 for readiness, and eventually 200 again. An idle socket can close when the database stops. Look for a later query that opens a new connection. Never rely on a fixed sleep for startup.

## Investigate the theatre

```text
Box office :18505 → api:8080    ─┐
                                ├→ db:5432 → records volume
Supervisor :18506 → report:8080 ─┘
```

The two HTTP services use the same image with different roles. Read `exercise/seed.sql` for the expected data. Both endpoints should work from the host. Leave the host mapping for local database tools configurable.

```sh
make up
make test
curl -i http://127.0.0.1:18505/seats
curl -i http://127.0.0.1:18506/summary
make logs
```

`make up` runs `docker compose -p iwy005-seats -f exercise/compose.yaml up -d --build`. Use `cd exercise` to run the shorter CLI commands from the example against this stack. Check `docker compose ps -a`, then compare `docker compose config` with `docker compose exec api node -p 'process.env.PGHOST'`. Check the report separately. Use `cd ..` before running Make again. Recreate services after changing Compose configuration. A restart alone keeps old settings.

| Check | Contract |
| --- | --- |
| seats | GET /seats returns HTTP 200 with A1 available, A2 taken and B1 available, in order. |
| summary | GET /summary returns HTTP 200 with `{"available":2}`. |
| readiness | During a database outage, the API stays live but becomes unhealthy in Compose. Once connectivity is restored it recovers. |

`make test TEST=seats` and `make test TEST=summary` just read data. **The full suite and `TEST=readiness` briefly stop and restart only the exercise database.** They observe consecutive probes and may take tens of seconds. If interrupted, run `make up`. A nonzero exit is expected until the selected contract works. The direct runner is `node tests/check.mjs exercise seats`. Use `make verify` for the full suite after each round of changes.

### Investigate before editing

1. Decide which caller to observe. Predict which DNS name should resolve and which port should accept a connection. A query from the host cannot establish what the caller sees.
2. Locate the first failed boundary. `ENOTFOUND` suggests name resolution, `ECONNREFUSED` suggests a reachable address with no accepting listener, and PostgreSQL error `28P01` means the server rejected a password. A 503 alone cannot tell them apart.
3. Choose a log near a connection or query. For this local fixture try `console.log({ host, port, type: typeof port })` after reading those two environment values. Or inspect `console.log({ rows: result.rowCount, isArray: Array.isArray(result.rows) })` immediately after an awaited query. If it never prints, log the error code and the first relevant application frame in the catch path. Never log the pool object or a connection string.
4. Change one setting, run `make up`, then rerun one check. Keep both services communicating on the Compose network. Verify the restored stack with a different host publication using `IWY005_DB_PORT=18533 make up` and `IWY005_DB_PORT=18533 make verify` if 18533 is free.

## Hints and cleanup

The checks correspond to `hints/issue-01/` (seats), `issue-02/` (summary) and `issue-03/` (readiness). Open only the next file as needed, starting with `cat hints/issue-01/hint-1.md`, then levels 2 and 3.

`make down` removes the two lab stacks' containers and networks while retaining volumes. `make reset` runs `down --volumes` for **iwy005-learn** and **iwy005-seats**, deleting their visits and seat data. The next start reruns the seed files. Both preserve code changes and cached images.
