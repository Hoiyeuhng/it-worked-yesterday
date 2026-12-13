# 005 · Docker Compose and networking

2/5 · 30–40 minutes · Docker, Compose v2.24+, Node.js 22+, Make, curl

The theatre's ticket counter and occupancy report share a database. Both processes start, but operators cannot see which seats are free. The dashboard even reports a healthy API during a database outage. Trace each request from the caller's network namespace.

## TL;DR

- **Learn** Trace requests between Compose services and distinguish liveness from readiness.
- **Do** Restore a theatre seating API and occupancy report backed by PostgreSQL.
- **Test** Check seat availability, the shared count and recovery after a database outage.

## Setup and tests

- **Engine** — Use a local Docker engine running Linux containers. The first build needs internet access.
- **Ports** — Reserve loopback ports 18515 for the library, 18505 and 18506 for the theatre, and 18532 for local database tools.
- **Workspace** — Start in this lab directory. Run one copy per engine. The credentials and data are disposable local fixtures.

**The full test briefly stops and restarts the theatre database.** If interrupted, run `make up` to restore the stack.

```sh
make setup
make learn
make up
make test
```

1. Expect the library visit check to pass. Both stacks run in the background.
2. Record the theatre failures. You can repeat the read-only checks individually with `make test TEST=seats` or `make test TEST=summary`.
3. After editing `exercise/`, run `make up` to recreate the services. Finish with `make verify` and `make down`.

## Learn with a library shelf

```text
Host :18515 → api:8080 → db:5432 → records volume
```

### 1. Compare visits before and after replacing the API

After `make learn`, read the count, add a visit and change the shelf.

```sh
curl -sS http://127.0.0.1:18515/visits
curl -sS -X POST http://127.0.0.1:18515/visits
IWY005_SHELF=Community make learn
curl -sS http://127.0.0.1:18515/visits
```

On a fresh volume, expect `{"shelf":"History","visits":1}` first. The POST adds one visit. Each `make learn` also adds one, so the last response should show `Community` and 3 visits.

### 2. Inspect the running stack

Switch to `learn/`. The detached `up` waits for healthy services and restores the default shelf. Keep rendered configuration private because it includes database credentials.

```sh
cd learn
docker compose config
docker compose up -d --build --wait
docker compose ps -a
docker compose logs --tail 20 api db
docker compose exec api node -e "require('node:dns').lookup('db', console.log)"
docker compose exec db psql -U visitor -d venue -c 'SELECT count(*) FROM visits'
docker compose run --rm --no-deps api node -p 'process.env.PGHOST'
curl -sS http://127.0.0.1:18515/visits
```

Compare the SQL and HTTP counts. Check that the address for `db` belongs to the project network.

- `exec` runs a command in an existing container.
- `run` creates a one-off container. By default it skips the service's published host ports.
- `docker compose up --build` runs in the foreground. If you choose that mode, send requests from another terminal and press Ctrl-C to stop the stack.

### 3. Observe an outage

Stay in `learn/`. Check readiness before stopping the database, then compare the two endpoints.

```sh
curl -i http://127.0.0.1:18515/ready
docker compose stop db
curl -i http://127.0.0.1:18515/live
curl -i http://127.0.0.1:18515/ready
docker compose ps -a
docker compose logs --tail 15 api
```

Expect `/live` to stay at 200 and `/ready` to drop from 200 to 503. Repeat `docker compose ps -a` after several probes. An idle connection may close when the database stops.

Restore the database and confirm that a new query succeeds. Expect `/ready` to return 200 again. Then leave the library directory.

```sh
docker compose up -d --wait
curl -i http://127.0.0.1:18515/ready
docker compose down
cd ..
```

### What controls each observation?

| Observation | Where to look in `learn/` |
| --- | --- |
| Shelf name | Set `IWY005_SHELF` on the `make learn` command so Compose and the host check see the same value. The service defaults to `History`. |
| Visit count | PostgreSQL runs `seed.sql` only when initializing a new data directory. The volume survives container replacement. |
| Query result | `Dockerfile` installs the client from the npm lockfile. In `server.mjs` a pool reuses connections and each `await` waits for the query result. |
| Caller address | Each container has its own `localhost`. Compose DNS resolves service names on the project network. The host uses a published port such as `127.0.0.1:18515:8080`. |
| Startup | Short-form `depends_on` orders startup. With `condition: service_healthy`, Compose waits for the dependency's health check. |
| Readiness | `pg_isready` checks whether PostgreSQL accepts connections. The application still needs valid credentials, a database and its schema. |

Compose keeps forwarding published ports and resolving service names even when a health check fails. Watch the probes to track recovery.

## Investigate the theatre

```text
Box office :18505 → api:8080    ─┐
                                ├→ db:5432 → records volume
Supervisor :18506 → report:8080 ─┘
```

### 1. Reproduce one symptom

From the lab directory, compare the two services with [the seat data](exercise/seed.sql). Both run the same image in different roles.

```sh
make up
make test TEST=seats
make test TEST=summary
curl -i http://127.0.0.1:18505/seats
curl -i http://127.0.0.1:18506/summary
make logs
```

| Hint | Check | Expected behavior |
| --- | --- | --- |
| [01](hints/issue-01/hint-1.md) | `seats` | GET /seats returns 200 with A1 available, A2 taken and B1 available, in order. |
| [02](hints/issue-02/hint-1.md) | `summary` | GET /summary returns 200 with `{"available":2}`. |
| [03](hints/issue-03/hint-1.md) | `readiness` | API `/ready` goes from 200 to 503 during the outage and back to 200 afterward. Compose marks the API unhealthy, then healthy again. `/live` stays at 200. |

`make test TEST=readiness` triggers the same outage as the full suite. Allow tens of seconds for consecutive probes. A failing check exits nonzero. To run a check directly, try `node tests/check.mjs exercise seats`.

### 2. Inspect each caller

Predict the address and port each caller should use. Compare the rendered configuration with the running processes.

```sh
cd exercise
docker compose ps -a
docker compose config
docker compose exec api node -p 'process.env.PGHOST'
docker compose exec report node -p 'process.env.PGHOST'
cd ..
```

| Signal | Next question |
| --- | --- |
| `ENOTFOUND` | Can the caller resolve the name? |
| `ECONNREFUSED` | Is anything listening at that address and port? |
| PostgreSQL `28P01` | Why did the server reject the password? |
| HTTP 503 | Which underlying error did the handler catch? |

After an awaited query, try `console.log({ rows: result.rowCount, isArray: Array.isArray(result.rows) })`. If it never prints, capture the error code and first application frame in the catch path. Never log the pool or connection string.

**Hints.** Select an issue number in the table to open the first hint. Try one experiment before reading the next hint in the same directory.

### 3. Verify and clean up

Keep service traffic on the Compose network and the host database port configurable. Change one setting at a time.

```sh
make up
make verify
```

`make up` runs `docker compose -p iwy005-seats -f exercise/compose.yaml up -d --build`. Restarting an existing container keeps its old settings.

If 18533 is free, repeat with a different host port.

```sh
IWY005_DB_PORT=18533 make up
IWY005_DB_PORT=18533 make verify
```

- `make down` removes both stacks' containers and networks. It keeps their volumes.
- `make reset` runs `down --volumes` for `iwy005-learn` and `iwy005-seats`. This **deletes all visits and seat data**. The next start reruns the seed files.

Both commands preserve your source edits and cached images.
