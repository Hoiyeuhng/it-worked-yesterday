# 001 · Node.js fundamentals

1/5 · 20–30 min · Node.js 22+, npm 10+, Make

A shipping team runs one CLI from a terminal and a scheduler. The default report works, yet operators cannot reliably select a hub, print a label or run the scheduled job. Your goal is to understand what a Node process actually sees when it starts.

## TL;DR

- **Learn** Trace how Node.js loads packages, arguments, settings and files.
- **Do** Get a parcel dispatch CLI working from both a terminal and a scheduler.
- **Test** Check the daily report, selected hub, printed label and scheduled run.

## Setup and tests

```sh
make setup
make learn
make test
```

The first run should report failures. Edit `exercise/`, rerun `make setup` after package changes and run `make verify`. Each command exits on its own.

## Read the launch contract

Node runs JavaScript outside the browser. Each invocation has its own arguments, environment and working directory. The OS passes strings to the process. A missing environment key is `undefined`. With `const mode = process.env.MODE ?? 'daily'`, an empty string still counts as supplied. `process.argv` starts with the executable and script paths, so the first user argument is at index 2.

Start with `learn/package.json`. The `scripts` map associates names with shell commands. `npm start -- ridge` forwards `ridge` to that command. npm runs the script at the package root and adds local package executables to PATH. A direct `node` launch keeps the caller's current directory. Use `process.cwd()` to inspect it.

- `npm install` resolves the manifest and can update `package-lock.json`. Commit that lockfile so another machine can reproduce the dependency graph. `npm ci` replaces installed packages using the lock and rejects mismatches. A build that fails at install has not yet started the program.
- `dependencies` are used at runtime. Development tools live in `devDependencies`. A deployment can omit development packages. This lab ships its tiny package as a local `file:` dependency, so setup needs no registry.
- `"type": "module"` selects ES modules for .js files. `export function area() {}` pairs with `import { area } from './area.js'`. A .cjs file always uses CommonJS, where `module.exports` is available as an ES default import. Static imports load before top-level code. Dynamic `await import(name)` loads on demand. A missing package can therefore affect just one command.
- An import like `./distance.cjs` is relative to its importing file. File operations on a relative string use the process directory. A URL such as `new URL('./trails.json', import.meta.url)` names a file beside the module. Pick the anchor that owns the file.

## Explore a working guide

Run all commands from this lab. `make setup` runs `npm --prefix learn ci` and `npm --prefix exercise ci --omit=dev`. Look at the three short files loaded by the trail CLI. `trail.js` selects a JSON entry and `distance.cjs` handles units.

```sh
make setup
make learn                        # npm --prefix learn start -- ridge
TRAIL_UNIT=mi node learn/trail.js ridge
TRAIL_UNIT=m node learn/trail.js lake
npm --prefix learn run check
```

Expect `ridge 12 km`, then `ridge 7.5 mi`. Each invocation logs the inputs to stderr, writes the answer to stdout and exits. Re-run to restart it. The unsupported unit produces a stack trace despite a passing syntax check. Read the message, then the first frame in your code and its caller. Use the file and line to inspect the input to that call. Repeat with `TRAIL_UNIT=km`.

## Investigate dispatch

```text
Terminal / scheduler → dispatch CLI → load manifest → JSON or printer label
```

The production job ships with `exercise/loads.json`. It accepts a hub through `HUB` and a print option through `--label`. One run should emit a single JSON object or label on stdout and exit 0. Keep the production install and invocation contract intact.

| Check | Reproduce from the lab directory | Expected stdout |
|---|---|---|
| daily | `make up` or `(cd exercise && node dispatch.js)` | `{"hub":"north","parcels":12}` |
| label · 01 | `(cd exercise && node dispatch.js --label)` | `NORTH \| 12 parcels` |
| hub · 02 | `(cd exercise && HUB=south node dispatch.js)` | `{"hub":"south","parcels":7}` |
| scheduler · 03 | `node exercise/dispatch.js` | Same as daily |

The last three checks fail on the initial checkout. For each, record whether the first difference is a process error or a wrong value. Choose one observation that would disprove your hypothesis. For example, temporarily add `console.error({ arg: process.argv[2], type: typeof process.argv[2] })` to inspect an option without polluting stdout. Never print the whole environment. For a breakpoint use `node inspect exercise/dispatch.js`, then `next`, `repl` to inspect a value, Ctrl+C to leave the REPL and `.exit` at the debugger prompt. Look for the first app frame after errors such as `ENOENT` or `ERR_MODULE_NOT_FOUND`.

## Measure progress

```sh
make test                         # node tests/check.js
make test TEST=hub                # node tests/check.js hub
make setup                        # repeat after package changes
make verify
```

Use any check ID from the table. All four must pass from a clean production install. Try printing a south label as a cross-check. Hints are separate files, starting with `hints/issue-01/hint-1.md`. Increase the hint number only when needed. `make down` is a reminder that no background process remains. `make reset` removes just the two installed node_modules directories, preserving your edits. Run setup again.
