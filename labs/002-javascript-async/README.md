# 002 · JavaScript async and runtime debugging

2/5 · 25–35 min · Node.js 22+ and Make · no external packages

A community bulletin tool imports subscriptions from another system. Operators report extra recipients, missing details and unusable drafts. Everything runs locally and the tool sends no messages.

## TL;DR

- **Learn** Follow JavaScript values through array operations and asynchronous work.
- **Do** Repair the bulletin preview, subscription lookup and draft generator in `exercise/`.
- **Test** Check which channels appear, which labels survive and when drafts are ready.

## Setup and tests

Run these commands from the lab directory. Every batch exits on its own.

```sh
make setup
make learn
make test
```

1. Confirm that the working catalog lists two shelves. Setup checks the syntax of both entry points with `node --check`.
2. Check the initial results. **Two controls pass and four checks fail**, including two lookups.
3. Use `make up` to preview the bulletin. Edit `exercise/` and run `make verify` after your changes.

## Explore the working library catalog

1. Open [reading.mjs](learn/reading.mjs) and the [shelf files](learn/shelves/). Follow one book from the file read through the availability filter to its printed title.
2. Run the commands in order. Predict the output before changing the shelf names.

   ```sh
   node learn/reading.mjs                 # same as make learn
   node learn/reading.mjs travel history
   node learn/reading.mjs absent
   ```

3. Check the default output. The diagnostic on stderr reports two shelves. Stdout lists `history Clay tablets`, then `travel Rail journeys`. Reversing the names reverses those lines.
4. Find the missing filename and first application frame in the `Catalog unavailable` trace. The command should exit nonzero. Compare a diagnostic just before the file read with one just after it. Which can be skipped on failure?

## Investigate the bulletin

```text
Command → subscription export → audience / one subscription / draft renderer → JSON
                                                        ↑
                                                   subject.txt
```

### Reproduce one failure

Read [subscriptions.json](exercise/subscriptions.json) and [subject.txt](exercise/subject.txt). Predict the shape of one subscription, one lookup result and one draft.

| Check | Command | Expected result |
|---|---|---|
| preview · [01](hints/issue-01/hint-1.md) | `node exercise/bulletin.mjs preview` | Only opted-in channels, `["library","park"]` |
| lookup · [02](hints/issue-02/hint-1.md) | `node exercise/bulletin.mjs lookup 41` | `{"channel":"library","label":"Community"}` |
| lookup · [02](hints/issue-02/hint-1.md) | `node exercise/bulletin.mjs lookup 43` | `{"channel":"park","label":""}` |
| compose · [03](hints/issue-03/hint-1.md) | `node exercise/bulletin.mjs compose park,library` | Library then park, each with subject `Weekend hours` |
| unknown | `node exercise/bulletin.mjs lookup 999` | `null` |
| empty | `node exercise/bulletin.mjs compose pool` | `[]` |

Lookup accepts a decimal ID and uses `Community` only when the label is absent. Compose takes an explicit selection independent of preview. Drafts must follow export order.

### Test your hypothesis

1. Pick a failing command and one control. Write down what observation would rule out your explanation.
2. Inspect the value at one boundary. Use `console.error({ type: typeof value, array: Array.isArray(value) })` with the variable you chose. Keep stdout reserved for JSON.
3. Compare short start and completion logs with the final output. Avoid logging real recipients or message contents.
4. Change one thing in [bulletin.mjs](exercise/bulletin.mjs) and repeat the same pair of commands.

For a breakpoint, run `node inspect exercise/bulletin.mjs lookup 41`. Use `sb('bulletin.mjs', N)` with a line number inside `run`, then `cont` and `repl`. For synthetic data, `console.dir(value, { depth: 3 })` shows nested values. Remove it before testing because it writes to stdout.

## Verify and clean up

1. Run `make test TEST=lookup` for both lookup cases. The raw command is `node tests/check.mjs lookup`. Substitute any check ID in the table.
2. Run `make verify`. Like `make test`, it runs `node tests/check.mjs`. All six checks should pass.

**Hints.** Select the issue number in the table for the first hint. Try one experiment before opening the next level in the same directory.

**Cleanup** requires no action. Each command reloads local fixtures. `make down` and `make reset` explain the lifecycle and leave source edits intact.

## Reference · Predict intermediate values

### Array operations and missing values

Start `node` in a terminal. Try these expressions one at a time and predict the result before pressing Enter.

```js
const rows = JSON.parse('[{"id":1,"title":""},{"id":2}]')
const titles = rows.map(r => r.title)
const named = rows.filter(r => r.title !== undefined)
const first = rows.find(r => r.id === 1)
first?.title ?? 'untitled'
rows.find(r => r.id === 9)?.title ?? 'missing'
```

| Operation | Result |
|---|---|
| `JSON.parse(text)` | Converts valid JSON to JavaScript values. Invalid JSON throws a `SyntaxError`. |
| `map` | Returns one result per entry. Here `titles` contains `''` and `undefined`. |
| `filter` | Keeps matching rows in order. Here only the first row has a title property. |
| `find` | Returns the first match or `undefined`. |
| `?.` | Stops at a `null` or `undefined` receiver. |
| `??` | Defaults only for `null` and `undefined`. The last expressions return `''` and `'missing'`. |

JSON can carry an explicit `null`. A missing property evaluates to `undefined` in JavaScript.

### Types and conversions

- Compare `typeof 2` with `typeof '2'`. Try `2 === '2'`, then `String(2) === '2'`. Strict equality performs no conversion.
- Compare `Boolean('0')` with `Boolean('')`. A nonempty string is truthy. Check how the producer encodes each field.

### Asynchronous work

In the same Node session, inspect the array before and after waiting for the results.

```js
async function double(n) { return n * 2 }
const work = [2, 3].map(double)
console.dir(work)
await Promise.all(work)
```

- **Start.** An async function returns a Promise. Its body runs synchronously until the first `await` suspends it.
- **Completion.** `Promise.all` returns results in input order, here `[4, 6]`. The first rejection rejects the aggregate. Other operations can keep running.
- **Errors.** Catch rejections where you wait for the work, for example `try { await operation() } catch (error) { console.error('read failed', error) }`.
- **Sequence.** `forEach` discards callback results. Use a `for...of` loop with `await` when each operation depends on the previous one.

Enter `.exit` to leave Node.
