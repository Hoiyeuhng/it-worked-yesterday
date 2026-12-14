# 003 · TypeScript REST API

2/5 · 30–40 min · Node.js 22+, npm 10+, curl, Make

A library uses a document API to manage short guides. Clients report inconsistent search results, confusing responses to missing documents and incomplete records.

## TL;DR

- **Learn** Trace a request through TypeScript, Express and an in-memory store.
- **Do** Repair the document API in `exercise/src/`.
- **Test** Check search results, saved fields and HTTP responses to missing or invalid input.

## Setup and tests

Use two terminals in the lab directory. The first install may need registry access.

1. **Terminal 1.** Install both packages, check their types and start the working room service. Leave it running in the foreground.

   ```sh
   make setup
   make check
   make learn
   ```

2. **Terminal 2.** Request rooms for at least five people. Expect HTTP 200 and only `oak`.

   ```sh
   curl -i 'http://127.0.0.1:4302/rooms?min=5'
   ```

3. **Terminal 1.** Stop the service with Ctrl+C. Run the document tests, which start their own servers.

   ```sh
   make test
   ```

4. Check the initial results. **Search, missing and create fail.** Edit `exercise/src/`, then run `make verify` to rebuild and retest.

## Explore the working room service

1. Start `make learn` again in terminal 1. It runs `(cd learn && npm run build && npm start)`.
2. In terminal 2, compare these requests. Predict how the type of `count` affects the response.

   ```sh
   curl -i -H 'Content-Type: application/json' -d '{"count":5}' http://127.0.0.1:4302/rooms/elm/check
   curl -i -H 'Content-Type: application/json' -d '{"count":"5"}' http://127.0.0.1:4302/rooms/elm/check
   ```

3. Expect HTTP 200 with `{"fits":false,"floor":"2"}`, then HTTP 400. Match each response to the method and status logged by the server.
4. Follow the requests through [app.ts](learn/src/app.ts). Find the first branch where the two inputs take different paths.
5. Stop with Ctrl+C. To change ports, run `PORT=4402 make learn` and adjust the URLs. This also helps if startup reports `EADDRINUSE`. Stop the new instance before continuing.

## Investigate the document API

```text
HTTP request → request logger → JSON parser → route → in-memory data → HTTP response
                                    ↓            ↓
                                  error middleware
```

### Reproduce the incident

1. **Terminal 1.** Run `make up` or `(cd exercise && npm run build && npm start)`. Leave this server running.
2. **Terminal 2.** Run these commands one at a time. Predict the status and body before each request. The first new document in a fresh process gets ID 28. If you already created one, use the ID returned by the POST.

   ```sh
   base=http://127.0.0.1:4303
   curl -i "$base/health"
   curl -i "$base/documents/14"
   curl -i "$base/documents?q=MaP"
   curl -i "$base/documents/900"
   curl -i -H 'Content-Type: application/json' -d '{"title":"New shelf","note":"Second floor"}' "$base/documents"
   curl -i "$base/documents/28"
   curl -i "$base/documents/bad"
   ```

3. Compare the HTTP status and JSON body separately. Use `health` and `read` as controls.

| Check | Expected behavior |
|---|---|
| health | HTTP 200 with `{"status":"up"}` |
| read | HTTP 200 for document 14, `Garden map` |
| search · [01](hints/issue-01/hint-1.md) | Case-insensitive title substring search. `MaP` returns only document 14. |
| missing · [02](hints/issue-02/hint-1.md) | HTTP 404 with a JSON error for a valid ID that does not exist |
| create · [03](hints/issue-03/hint-1.md) | HTTP 201 with a generated ID and all supplied fields. A fresh GET returns the same document. |
| validation | HTTP 400 for invalid IDs, blank titles or non-text notes. Accept a title alone and trim it. |

### Trace one request

1. Pick one failing request. Write a hypothesis and identify two points in [app.ts](exercise/src/app.ts) where you could disprove it.
2. Log only the fields you need. Try `console.log({ method: req.method, type: typeof req.body?.title })` or `console.log({ fields: Object.keys(created) })`. Keep full bodies, tokens and document text out of logs.
3. Stop with Ctrl+C, rebuild with `make up` and replay the request. Restarting clears all in-memory records. Recreate any inputs the request depends on.
4. Identify the first unexpected observation. If the server throws, find the first application frame in `src/` and compare its inputs with the expected values.

### Optional debugger

Stop the manual server before starting the debugger on the same port.

```sh
make build
node --inspect-brk --enable-source-maps exercise/dist/server.js
```

1. Attach a local Node debugger. Set a breakpoint at `await save(input)` in `exercise/src/app.ts` and resume.
2. Replay the POST to `/documents` from terminal 2. Step over the call and inspect the result before the response goes out.
3. Resume the process and stop it with Ctrl+C before restarting `make up`.

## Verify and clean up

1. Run `make test TEST=search` for one check. Substitute any ID in the table.
2. Run `make verify` for all six. Tests launch fresh servers on temporary loopback ports. The raw commands are `npm --prefix exercise run build` and `node tests/check.mjs`, with an optional check ID after the script name.
3. Restart `make up` after changes and repeat the original request. Use Ctrl+C to stop the foreground server.

**Hints.** Select the issue number in the table for the first hint. Try one experiment before opening the next level in the same directory.

**Cleanup.** `make down` reminds you to stop servers manually. After stopping them, `make reset` removes only `node_modules/` and `dist/` in both packages. It preserves source edits. Run `make setup` before restarting.

## Reference · Read a TypeScript service

### Types and runtime input

```ts
interface Seat { code: string; capacity: number; floor?: string }
async function reserve(seat: Seat, guests: unknown): Promise<boolean> {
  if (typeof guests !== 'number') throw new Error('Expected a number');
  return guests <= seat.capacity;
}
```

- **Shape.** `Seat` requires a code and capacity. The question mark makes `floor` optional. `Omit<Seat, 'code'>` describes input for a service that assigns its own code.
- **Narrowing.** `unknown` requires a check before comparison. The guard narrows `guests` to a number. Type annotations disappear during compilation, so HTTP input still needs runtime checks.
- **Return value.** `Promise<boolean>` resolves to a boolean on success. A thrown error rejects the promise.

### Build and launch

| File or command | Role |
|---|---|
| `src/server.ts` and `src/app.ts` | Start the listener and define the routes, respectively. |
| `tsconfig.json` | `strict` enables stronger checks. `NodeNext` follows Node module rules, so local imports use emitted `.js` names. |
| `make setup` | Runs `npm ci` against each package's lockfile. |
| `make check` | Runs `tsc --noEmit` in both packages. TS2322 indicates an incompatible assignment. |
| `make build` | Compiles the exercise to `dist/`. Source maps connect stack frames to `.ts` files. Rebuilding overwrites generated JavaScript. |

### Express request flow

- **Middleware** runs in registration order. Send a response or call `next()` to pass control.
- **Path and query.** `/rooms/:code/check` supplies `req.params.code` as text. `?min=5` populates `req.query`. Repeating a key can produce an array.
- **Body.** With a JSON content type, `express.json()` parses input into `req.body`. Validate the shape and types before use.
- **Response.** `res.status(201).json(value)` sets the status and serializes the body. Express 5 passes rejected async handlers to four-argument error middleware. Use a safe client message for server errors (500).
