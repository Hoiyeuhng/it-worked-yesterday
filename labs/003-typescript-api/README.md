# 003 · TypeScript REST API

2/5 · 30–40 min · Node.js 22+, npm 10+, curl, Make

A library uses a document API to manage short guides. Clients report inconsistent search results, confusing responses to missing documents and incomplete records. Learn to trace a request through a typed program and verify the contract at the HTTP boundary.

## TL;DR

- **Learn** Trace an HTTP request through TypeScript, Express and an in-memory store.
- **Do** Repair a document API so readers can create, retrieve and search guides.
- **Test** Check saved fields, search results and HTTP responses for missing or invalid input.

## Setup and tests

```sh
make setup
make learn
```

In another terminal, run `curl -i 'http://127.0.0.1:4302/rooms?min=5'`. Stop the example with Ctrl+C in the first terminal. The tests start their own servers.

```sh
make test
```

Edit `exercise/` and run `make verify` to rebuild and retest.

## Read a small TypeScript service

```ts
interface Seat { code: string; capacity: number; floor?: string }
async function reserve(seat: Seat, guests: unknown): Promise<boolean> {
  if (typeof guests !== 'number') throw new Error('Expected a number');
  return guests <= seat.capacity;
}
```

An interface describes the required shape of a value. A question mark makes a property optional. `unknown` forces a check before use. After the guard, TypeScript narrows guests to number. The async signature promises a boolean on success, much like `Task<bool>` in C#. A thrown error rejects the promise. An annotation disappears when compiled. It never validates HTTP input at runtime. `Omit<Seat, 'code'>` describes an input without a code, useful when a service assigns identifiers.

Each app uses `src/server.ts` for the port and `src/app.ts` for routes. In `tsconfig.json`, strict enables stronger type checks, NodeNext follows Node module rules, and outDir sends generated JavaScript to dist. Imports use the emitted .js name. Source maps connect stack frames back to .ts. `npm run check` runs `tsc --noEmit`. `npm run build` compiles. A TS2322 error means a value violates its declared type. A running server can still send a valid but incorrect response.

Express processes middleware in registration order. A handler must return a response or pass control via `next()`. A normal path looks like this.

```text
HTTP request → request logger → JSON parser → route → in-memory data → HTTP response
                                    ↓            ↓
                                  error middleware
```

- A route like `/rooms/:code/check` puts the URL segment in `req.params.code` as text. `?min=5` populates `req.query`, where repeated keys can produce arrays. Validate before conversion.
- With the JSON Content-Type, `express.json()` parses the request into `req.body`. Treat it as untrusted. A JSON string and a number are distinct.
- `res.status(201).json(value)` sets a code then serializes a response. Clients distinguish success (200), creation (201), invalid input (400), absence (404) and server failure (500). In Express 5, rejected async handlers propagate to four-argument error middleware. Use a safe client message and log only necessary context.

## Explore room bookings

Run from the lab root. Setup runs `npm ci` inside both packages using their locks. The first run requires registry access. Check runs both type checks. Learn builds and starts the reference service in the foreground, equivalent to `(cd learn && npm run build && npm start)`.

```sh
make setup
make check
make learn
```

In a second terminal run these requests.

```sh
curl -i 'http://127.0.0.1:4302/rooms?min=5'
curl -i -H 'Content-Type: application/json' -d '{"count":5}' http://127.0.0.1:4302/rooms/elm/check
curl -i -H 'Content-Type: application/json' -d '{"count":"5"}' http://127.0.0.1:4302/rooms/elm/check
```

Expect only oak, then `{"fits":false,"floor":"2"}`, then a 400. Compare the final two bodies and the method/status log. Stop with Ctrl+C. Try `PORT=4402 make learn` and adjust the URL to verify port selection. A startup `EADDRINUSE` indicates another process owns the port. Choose another port.

## Debug the document API

Run `make up` or `(cd exercise && npm run build && npm start)`. Use a second terminal for the requests below. The last request assumes the first create on a fresh process. Otherwise use the ID the server returns. Records are in memory and last for this process only. The same middleware flow now feeds document handlers.

```sh
base=http://127.0.0.1:4303
curl -i "$base/health"
curl -i "$base/documents/14"
curl -i "$base/documents?q=MaP"
curl -i "$base/documents/900"
curl -i -H 'Content-Type: application/json' -d '{"title":"New shelf","note":"Second floor"}' "$base/documents"
curl -i "$base/documents/28"
```

| Check | Contract |
|---|---|
| health / read | 200 and status up. Document 14 is Garden map. |
| search · 01 | Search title substrings without regard to case. MaP should return just 14. |
| missing · 02 | A valid, absent ID returns 404 and a JSON error. |
| create · 03 | 201 with generated ID and all supplied fields. Reopening the document returns those same fields. |
| validation | Reject invalid IDs, blank titles or non-text notes with 400. Trim titles. Allow a title alone. |

Predict the request shape and status before each call. Use `curl -i` to distinguish headers from the body. Choose two boundaries and add small probes such as `console.log({ method: req.method, type: typeof req.body?.title })` or `console.log({ fields: Object.keys(created) })`. Avoid logging complete bodies, tokens or document text. Follow one request and identify where the first divergence occurs. For unexpected failures use `console.error('request failed', error.name)` and inspect the stack in a local debugger. Find the first frame in src and compare input with return value.

Run `make build`, then `node --inspect-brk --enable-source-maps exercise/dist/server.js`. Attach a local Node debugger, set a breakpoint inside a handler in src/app.ts, resume, send one request and step over the awaited operation. Inspect the result before the response is sent. Stop and rebuild after edits. Editing dist will be overwritten.

## Verify progress

Use `make test TEST=search` for a single group or `make verify` for all six. Raw commands are `npm --prefix exercise run build` then `node tests/check.mjs search` or `node tests/check.mjs`. They use fresh HTTP servers on ephemeral loopback ports, independent of the manual instance. Re-run the original curl request against your rebuilt service.

Hints start at `hints/issue-01/hint-1.md`. Open one level at a time for the matching issue. Ctrl+C stops the server and clears its in-memory records. `make down` reminds you of that step. `make reset` removes only both packages' node_modules and compiled dist directories. Source edits survive. Run setup before restarting.
