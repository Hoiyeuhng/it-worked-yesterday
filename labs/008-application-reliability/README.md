# 008 · Application reliability

2–3/5 · 30–45 min · Node.js 22+, curl, Make · no external packages

A venue's reservation API looks healthy during an outage. Customers see inconsistent bookings after retrying, and rolling restarts can interrupt accepted work. Your objective is to preserve a predictable HTTP contract across failures.

## TL;DR

- **Learn** Observe deadlines, retries and graceful shutdown during controlled faults.
- **Do** Keep a reservation service predictable through outages and restarts.
- **Test** Check readiness, one booking per request key and completion of in-flight work.

## Setup and tests

```sh
make setup
make learn
```

In another terminal, run `curl -i http://127.0.0.1:4808/forecast`. Type `quit` in the first terminal to stop the demo. Tests start fresh sessions.

```sh
make test
```

Edit `exercise/` and run `make verify` to check recovery.

## Learn the failure boundaries

```text
curl → HTTP API (child process) → local HTTP dependency → in-memory records
                ↑                         ↑
              SIGTERM                fault controls
                └──────── run.mjs ────────┘
```

The dependency models a database-backed service using a local in-memory ledger. Both network hops use real loopback HTTP. No database installation or external service is required. Inspect `shared/request.mjs` first. It provides the 800 ms per-attempt deadline, backoff and structured logging. `shared/dependency.mjs` implements controlled faults. The launcher owns the child and fixture. Change application behavior in `exercise/server.mjs`.

- **Liveness and readiness.** Liveness asks whether the process can serve requests. Readiness asks whether sending business traffic is useful. A database connection refusal may surface as `TypeError: fetch failed` with the cause `ECONNREFUSED`. A reachable dependency may also return an HTTP error. Compare transport, HTTP status and payload separately. A dependent service should recover when connectivity returns.
- **Timeouts.** Without a deadline, a hung request can occupy a connection indefinitely. `AbortSignal.timeout(800)` interrupts a stalled fetch, including body reads. This service translates a deadline to 504. Stopping the caller's wait cannot undo work already committed elsewhere.
- **Retry budgets.** The demo gives a 503 at most two retries. Exponential backoff doubles the delay ceiling per attempt. Full jitter selects a random delay below that ceiling so clients avoid retrying in lockstep. Here the first two ceilings are 40 and 80 ms. Individual waits vary, but acceptance never depends on a precise duration. Production systems also need an overall deadline and should avoid retrying invalid requests.
- **Idempotency.** A payment or reservation may commit even if its acknowledgement is lost. A logical operation should have the same effect when repeated. A keyed ledger can return the existing result. A real database should enforce uniqueness atomically, bind the key to the caller and payload, and retain it across restarts.
- **Shutdown.** SIGTERM asks a process to stop. A draining service stops taking new work, completes accepted requests and releases resources. `server.close` stops the listener and reports completion asynchronously. In a real service, also remove readiness, close database pools and bound the grace period. Immediate process exit can interrupt pending I/O.

## Explore a working weather service

Use two terminals in the lab. Setup runs `node --check` on both entry files. Learn runs `node run.mjs learn`. Set `PORT=4908 make learn` to change the client port if needed and adjust curl accordingly.

```sh
make setup
make learn
```

Use terminal B for requests. In terminal A, type a mode name and press Return. The API logs JSON events alongside the controls.

```sh
base=http://127.0.0.1:4808
curl -i "$base/forecast"
curl -i "$base/live"
```

1. Expect 200 with `{"sky":"clear"}`. Read `learn/server.mjs` and correlate the attempt number with the HTTP result.
2. Enter `interrupt` and repeat the forecast. A one-shot 503 is followed by a success. Enter `offline` and retry. Three 503 responses exhaust the budget, while live stays 200.
3. Enter `stall` and retry. A request remains unanswered until the deadline produces 504. Enter `normal`, then `restart`. The dependency listener reopens on its own port. Confirm that forecasts recover.
4. Enter `drain` to send SIGTERM to this session's child. Look for draining and stopped events. Restart with the same command. Enter `quit` before moving on.

## Investigate reservations

Run `make up` or `node run.mjs exercise` in terminal A. Use B for these probes. Every POST requests one seat for a synthetic operation. No user data is required.

```sh
base=http://127.0.0.1:4808
curl -i "$base/live"
curl -i "$base/ready"
curl -i -X POST -H 'Idempotency-Key: demo-1' "$base/reserve"
```

| Check | Experiment and acceptance criteria |
|---|---|
| healthy | Under normal conditions both probes return 200. Two different keys create two seats. Type `count` in A to see the total. |
| outage · 01 | Set `offline`. Live should remain 200. Ready and new reservations should return 503. |
| restart | Restore `normal`. The automated check stops the dependency, probes during the gap and reconnects to the same address. Expect 503 then 200 for readiness. |
| timeout | Set `stall`, POST with a new key and expect 504. Restore `normal` and verify liveness. |
| replay · 02 | Note the count. Set `interrupt`, POST with a fresh key and repeat the same request. Expect the same seat twice and a count increase of one. |
| drain · 03 | Run `make test TEST=drain`. A controlled gate holds a request at the dependency until SIGTERM reaches the API. The original caller should receive a complete 200 response before clean exit. |

The automated gate avoids a race with typing. No sleeps are needed to trigger failures. The `restart` command cycles the fixture's listener while preserving the in-memory ledger. Quitting the entire session discards it.

Choose two boundaries to instrument. Before a call, record an operation label and attempt number. After the await, inspect `console.error({ status: result.status, kind: typeof result.body })`. For a connection error inspect `error.cause?.code` and the first application frame in the stack. Compare `res.on('finish', () => log('response-finished'))` with the shutdown event. Keep keys and customer data out of logs. To inspect a suspended request, use a debugger with automatic child attachment on `node run.mjs exercise` and set a breakpoint in the route. Pausing longer than the deadline can itself change observed behavior. Confirm hypotheses without pausing.

## Verify and reset

```sh
make test
make test TEST=drain
make verify
```

Raw equivalents are `node tests/check.mjs` and `node tests/check.mjs drain`. Tests start fresh sessions on ephemeral ports. All six groups must pass. Start with `hints/issue-01/hint-1.md` for the matching issue and move one level at a time. `make logs`, `make down` and `make reset` describe the foreground controls. Enter `drain` or `quit` in the running terminal, then relaunch for a fresh ledger. No files or unrelated processes are removed.
