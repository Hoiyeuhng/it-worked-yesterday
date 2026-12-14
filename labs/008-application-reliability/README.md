# 008 · Application reliability

2–3/5 · 30–45 min · Node.js 22+, curl, Make · no external packages

A reservation API looks healthy during an outage. Customers see inconsistent bookings after retrying, and rolling restarts can interrupt accepted work.

## TL;DR

- **Learn** Observe deadlines, retries and graceful shutdown during controlled faults.
- **Do** Keep a reservation service predictable through outages and restarts.
- **Test** Check readiness, one booking per request key and completion of in-flight work.

## Setup and tests

Open two terminals in this lab directory.

1. **Terminal A** — Check both entry files and start the working weather API in the foreground.

   ```sh
   make setup
   make learn
   ```

2. **Terminal B** — Request a forecast. Expect HTTP 200 and `{"sky":"clear"}`.

   ```sh
   base=http://127.0.0.1:4808
   curl -i "$base/forecast"
   ```

3. **Terminal A** — Try the weather experiments below or type `quit` and press Return.
4. **Terminal B** — Run `make test` to expose the reservation failures. After editing `exercise/server.mjs`, run `make verify`. Tests start fresh sessions on ephemeral ports.

If port 4808 is busy, use `PORT=4908 make learn` and `PORT=4908 make up`. Change `base` in terminal B to match.

## Experiment with the weather service

In terminal A, type one command at a time and press Return. In B, repeat these requests after each change.

```sh
curl -i "$base/forecast"
curl -i "$base/live"
```

| Enter in A | What to observe |
| --- | --- |
| `interrupt` | One downstream 503, then success. Compare the attempt numbers in A with the final HTTP response in B. |
| `offline` | Three downstream 503s exhaust the retry budget. The forecast returns 503 while `/live` stays at 200. |
| `stall` | The dependency leaves the request unanswered. The forecast returns 504 at the deadline. |
| `normal`, then `restart` | The dependency reopens its listener on the same port. Confirm that forecasts recover. |
| `drain` | The launcher sends SIGTERM to the API. Look for `draining` and `stopped` events as the session ends. |

Read `learn/server.mjs` and predict which responses trigger a retry. To repeat the experiment, run `make learn` again. End the weather session before starting reservations.

## Investigate reservations

### 1. Establish a control

Run `make up` in terminal A. In B, run these requests. Use a synthetic key for each new booking.

```sh
curl -i "$base/live"
curl -i "$base/ready"
curl -i -X POST -H 'Idempotency-Key: demo-1' "$base/reserve"
```

Type `count` in A to see the total. The `restart` command cycles only the dependency listener and keeps the ledger. Ending the session discards it.

### 2. Compare six checks

Use `make test TEST=outage` in terminal B to run one row. Substitute any test ID below. Automated checks have their own ledger and fault controls.

| Test ID · issue | Experiment | Required result |
| --- | --- | --- |
| healthy | In normal mode, check both probes and POST with two different keys. | Both probes return 200. Two seats are stored. |
| outage · [01](hints/issue-01/hint-1.md) | Type `offline` and repeat the probes and a new booking. | Live stays 200. Ready and new reservations return 503. |
| restart | Type `normal`. Run `make test TEST=restart` to probe during a controlled gap in connectivity. | Ready returns 503 during the gap, then 200 after reconnection. |
| timeout | Type `stall`, POST with a new key and check liveness. Restore `normal`. | The POST returns 504. Live stays 200. |
| replay · [02](hints/issue-02/hint-1.md) | Note the count. Type `interrupt`, POST with a fresh key, then repeat the same request. | Both responses identify the same seat. The count increases by one. |
| drain · [03](hints/issue-03/hint-1.md) | Run `make test TEST=drain`. The dependency holds a reservation until SIGTERM reaches the API. | The caller receives a complete 200 response before clean exit. |

The drain check controls when the request resumes. You can reproduce the timing without sleeps or racing the keyboard.

### 3. Trace the first divergence

```text
curl → HTTP API (child process) → local HTTP dependency → in-memory records
                ↑                         ↑
              SIGTERM                fault controls
                └──────── run.mjs ────────┘
```

Both hops use loopback HTTP. Read `shared/request.mjs` for the deadline, backoff and logs, and `shared/dependency.mjs` for the faults. Choose two points to observe.

- **Before a call** — Record an operation label and attempt number. Keep keys and customer data out of logs.
- **After the await** — Try `console.error({ status: result.status, kind: typeof result.body })`. Compare the HTTP status with the payload.
- **On connection failure** — Inspect `error.cause?.code` and the first application frame. A refused connection can appear as `TypeError: fetch failed` with cause `ECONNREFUSED`.
- **During shutdown** — Compare `res.on('finish', () => log('response-finished'))` with the shutdown event.

To pause in the route, enable automatic child attachment in a debugger and launch `node run.mjs exercise`. A long pause can itself trigger a timeout. Repeat the experiment without pausing.

**Hints.** Select an issue number in the table to open the first hint. Try one experiment before reading the next hint in the same directory.

## Verify and reset

1. After edits, type `quit` and restart `make up` to reload the interactive API.
2. Rerun the targeted check, then the full suite. All six groups must pass.

   ```sh
   make test TEST=drain
   make verify
   ```

3. Enter `drain` or `quit` in A to end that session. Relaunch for a fresh ledger. No files or unrelated processes are removed.

`make logs`, `make down` and `make reset` print reminders. The running terminal owns the controls.

## Reference

| Concept | What to watch for |
| --- | --- |
| Liveness | Can the process answer a probe? |
| Readiness | Can the service handle business traffic with its current dependencies? Check recovery when connectivity returns. |
| Deadline | `AbortSignal.timeout(800)` covers each fetch and body read. A timeout ends the wait but cannot undo work committed elsewhere. |
| Retry budget | The demo retries a 503 at most twice. Exponential backoff doubles the delay ceiling from 40 to 80 ms. Full jitter picks a random delay below each ceiling. |
| Idempotency | A reservation can commit before its acknowledgement is lost. Repeating the same logical operation should have the same effect. |
| Shutdown | A draining service stops taking new work and finishes accepted requests. `server.close` reports completion asynchronously. Immediate exit can interrupt pending I/O. |

In production, bound total retry time and avoid retrying invalid requests. Enforce uniqueness atomically, bind keys to callers and payloads, and retain results across restarts. During shutdown, withdraw readiness, close database pools and bound the grace period.

**Raw commands** — Setup runs `node --check` on both entry files. Launch with `node run.mjs learn` or `node run.mjs exercise`. Run `node tests/check.mjs` for all checks or `node tests/check.mjs drain` for one.
