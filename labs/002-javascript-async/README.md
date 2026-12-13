# 002 · JavaScript async and runtime debugging

2/5 · 25–35 min · Node.js 22+ and Make · no external packages

A community bulletin tool imports an export from another system. Operators report extra recipients, missing subscription details and unusable drafts. The tool only previews content locally. Your task is to identify where runtime values diverge from the contract.

## TL;DR

- **Learn** Follow JavaScript values through array operations and asynchronous work.
- **Do** Restore recipient previews and draft generation for a community bulletin.
- **Test** Check the recipient list, subscription lookups and the order of completed drafts.

## Setup and tests

```sh
make setup
make learn
make test
```

Use `make up` to preview the bulletin. Investigate the failing checks in `exercise/` and run `make verify` after your changes.

## Learn to predict intermediate values

`JSON.parse(text)` converts valid JSON to JavaScript values. Invalid JSON throws a SyntaxError. Parse this example in `node` and predict each result before running it.

```js
const rows = JSON.parse('[{"id":1,"title":""},{"id":2}]')
const titles = rows.map(r => r.title)
const named = rows.filter(r => r.title !== undefined)
const first = rows.find(r => r.id === 1)
first?.title ?? 'untitled'
rows.find(r => r.id === 9)?.title ?? 'missing'
```

`map` returns one result per entry. `filter` returns a subset, preserving order. `find` stops at the first match and otherwise returns `undefined`. Missing properties also evaluate to `undefined`. JSON can explicitly carry `null`, loosely comparable to Python's None. JavaScript distinguishes both values, and JSON has no undefined literal. Optional chaining stops at a nullish receiver. `??` defaults only for null and undefined, preserving empty strings, false and zero. Here the final two expressions return `''` and `'missing'`.

Check `typeof 2`, `typeof '2'`, `2 === '2'`, `String(2)`, `Boolean('0')` and `Boolean('')`. Strict equality does no type conversion. Loose equality may convert types. A nonempty string is truthy even when its characters look like a negative choice. Decode each input according to its producer's schema.

An async function immediately returns a Promise, similar to a C# Task. JavaScript runs its synchronous prefix first. At `await`, the function suspends and the event loop can process other work. A Promise represents eventual fulfillment or rejection. The following REPL experiment illustrates the difference between starting work and observing completion.

```js
async function double(n) { return n * 2 }
const work = [2, 3].map(double)
console.dir(work)
await Promise.all(work)
```

The last value is `[4, 6]`. Promise.all preserves input order even if I/O completes in another order. The first rejection rejects the aggregate without cancelling sibling work. Use `try { await operation() } catch (error) { console.error('read failed', error) }` around the point where rejection is observed. A detached operation can escape that catch. `forEach` discards callback results and returns undefined. Use it for synchronous effects. To process work sequentially, use a `for...of` loop with await.

## Run a working library catalog

Read `learn/reading.mjs` and the two shelf files. Each shelf is read asynchronously, parsed and filtered. The CLI prints groups in requested order and exits. Every command below starts a fresh process from this lab directory.

```sh
make setup           # node --check on both .mjs entry points
make learn           # node learn/reading.mjs
node learn/reading.mjs travel history
node learn/reading.mjs absent
```

The default stderr log says two shelves were requested. Stdout lists `history Clay tablets`, then `travel Rail journeys`. Reversing the names reverses output. A missing shelf gives a nonzero exit and a `Catalog unavailable` trace. Locate the failing filename and first application frame. Move a diagnostic from just before to just after the file read. Which log can be skipped on failure?

## Investigate the bulletin

```text
Command → subscription export → audience / one subscription / draft renderer → JSON
                                                        ↑
                                                   subject.txt
```

Read `exercise/subscriptions.json` and the subject. Preview honors opt-ins. Lookup accepts a decimal ID and returns a channel with its label, falling back to `Community` only for absent labels. Compose receives explicitly chosen channels, independent of preview, and prints complete drafts in export order. The following examples give the acceptance criteria.

| Check | Run from this directory | Expected |
|---|---|---|
| preview · 01 | `make up` or `node exercise/bulletin.mjs preview` | `["library","park"]` |
| lookup · 02 | `node exercise/bulletin.mjs lookup 41` | `{"channel":"library","label":"Community"}` |
| lookup · 02 | `node exercise/bulletin.mjs lookup 43` | park with an empty label |
| compose · 03 | `node exercise/bulletin.mjs compose park,library` | library then park, each with subject `Weekend hours` |
| unknown / empty | lookup 999 / compose pool | `null` / `[]` |

Before editing, predict the shape of a single row, a lookup result and one rendered draft. Choose where to inspect them. Use `console.error({ type: typeof value, array: Array.isArray(value) })` for shape and `console.dir(value, { depth: 3 })` for synthetic data only. The latter writes to stdout, so remove it before checking JSON. Place short start/end logs around work and compare with the final output. For a breakpoint run `node inspect exercise/bulletin.mjs lookup 41`, use `sb('bulletin.mjs', N)` with a line number inside run, then `cont` and `repl`. Avoid logging real recipients or message contents.

## Verify

```sh
make test                       # node tests/check.mjs
make test TEST=lookup           # node tests/check.mjs lookup
make verify
```

All six checks should pass. Use the check IDs in the table. Open `hints/issue-01/hint-1.md` and progress to hints 2 and 3 only when needed, substituting the issue number. Each batch exits on its own. `make down` and `make reset` explain the lifecycle. There is no generated state or background service. Edits persist.
