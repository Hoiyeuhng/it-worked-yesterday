# Debugging by experiment

Keep a scratchpad with five columns. Write the first four **before** editing.

| Request and expected behavior | Actual observation | Hypothesis | Discriminating experiment | Outcome |
| --- | --- | --- | --- | --- |
| GET /items/7 → 200 | 404, listing includes 7 | The running instance has no data | Read the list and detail from the same process | Both hit the same process. Reconsider how it selects an item. |

## 1. Reproduce

1. In a clean terminal, record `git rev-parse --short HEAD`, `git status --short`, the tool versions and `pwd`.
2. Run the failing command. Record its output and check `echo $?` immediately. For HTTP, use `curl -i` to include the status and headers.
3. Repeat once, then change a single input for a control. Keep the shortest reliable reproduction.

> I can reproduce this with one request. I expect a record and receive a 404. I’ll repeat it with a known record to see whether the failure is specific to this input.

## 2. Localize

Trace the request through the system. At each boundary, compare the contract with an observation.

```text
Source → install → build → process → listener → handler → dependency → response
```

| Observation | Next check |
| --- | --- |
| Compilation failed | Read the first compiler diagnostic before debugging the listener. |
| Container running, connection refused | Check startup logs and the listener. Compare a host request with one from the caller’s network namespace. |
| HTTP 503 | Identify which service answered and check its dependencies. |

Inspect the configuration seen by the running process. Read the failing component’s stderr before interpreting a wrapper error such as a failed Make target.

> The client got an HTTP response. I’ll check whether our handler saw the request before looking at the database.

## 3. Hypothesize

Write two explanations that predict different observations. For example, an empty result may mean zero rows came back, or the mapping step discarded them. Count rows before and after the transformation. Decide which result would change your mind.

> My current hypothesis is that the application is receiving an unexpected configuration value. I’ll check the effective runtime configuration before changing the code.

## 4. Investigate

### Log one observation

**For CLIs that print JSON, use `console.error` for diagnostics.** A `console.log` line becomes part of stdout and can break the next program’s JSON parser.

Pick one of these probes. Place it immediately before and after a boundary you chose. Predict its output first.

```js
console.error("handler entered")                     // Did this path run?
console.error({ id, type: typeof id })               // Does the key match the contract?
console.error({ isArray: Array.isArray(items) })     // typeof alone groups arrays with objects.
console.error({ status: response.status })           // Did a remote endpoint answer?
console.error({ cwd: process.cwd() })                // Which directory anchors relative paths?
console.error({ value })                             // Inspect a small, sanitized fixture.
```

Use a request ID in concurrent services. Never log tokens, passwords, entire environments, connection strings, real documents or unfiltered request bodies. Error messages can contain sensitive input too. Use synthetic data and redact before sharing.

### Time an asynchronous operation

In a service, use this inside an async function with one request in flight. Concurrent timers need distinct labels. For a CLI, keep timing output off stdout.

```js
console.time("query")
try {
  const rows = await readRows()
  console.log({ count: rows.length, firstType: typeof rows[0]?.id })
  return rows
} catch (error) {
  console.error("request failed", error)
  throw error
} finally {
  console.timeEnd("query")
}
```

- Inspect the resolved value where the caller consumes it. Compare entry, completion and response order.
- Rethrow the original error to keep its stack. Read the error class and message, the first relevant application frame, its caller and any nested cause.

### Pause at a breakpoint

- **JavaScript** — Run `node inspect path/to/script.js`. Use `next`, `step`, `repl` and `cont`. A temporary `debugger` statement stops at a chosen boundary when attached.
- **Compiled TypeScript** — In a built package such as Lab 003’s `exercise/`, run `node --enable-source-maps --inspect-brk dist/server.js` and attach a local debugger.

Inspect arguments, local values and the call stack. Keep the inspector bound to loopback. A paused process may trigger real timeouts.

> I expected three rows at this boundary and saw three. The next step returns none, so I’ll inspect its input types.

## 5. Fix

Change one cause. Preserve the acceptance criteria, error handling and production launch command. Use `git diff` to look for unrelated edits. Remove temporary instrumentation or replace it with a safe, useful signal. Avoid increasing a timeout simply because an error mentions time.

> I’ll make the smallest change that explains both observations and rerun the same request.

## 6. Verify

Start with the original failing command, then the control. Run the targeted check and full verification. Try missing input, an empty result, a restart or a repeated request as appropriate. Restart cleanly to rule out stale builds. Record what you could not test. Propose a regression check at the boundary that failed.

> The original request now returns the expected record. The missing-record case still returns 404. I’ll check a clean restart before calling this resolved.
