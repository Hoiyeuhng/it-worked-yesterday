# 001 · Node.js fundamentals

1/5 · 20–30 min · Node.js 22+, npm 10+, Make

A shipping team runs a parcel report from a terminal and a scheduler. The default report works, but operators have trouble selecting a hub, printing a label and running the scheduled job.

## TL;DR

- **Learn** Trace the arguments, settings, packages and files a Node.js process sees.
- **Do** Repair the dispatch CLI in `exercise/` without changing how operators launch it.
- **Test** Check each report and label against the expected output.

## Setup and tests

Run these commands from the lab directory. Each command exits on its own.

```sh
make setup
make learn
make test
```

1. Look for `ridge 12 km` from the working trail guide.
2. Check the initial test results. **Daily passes. Label, hub and scheduler fail.**
3. Investigate one failure at a time. After editing `exercise/`, rerun `make setup` if packages changed, then `make verify`.

## Explore the working trail guide

1. Open [trail.js](learn/trail.js). Follow the trail name into [trails.json](learn/trails.json) and the distance into [distance.cjs](learn/distance.cjs).
2. Run the commands in order. Compare the input log on stderr with the answer on stdout.

   ```sh
   npm --prefix learn start -- ridge   # same as make learn
   TRAIL_UNIT=mi node learn/trail.js ridge
   TRAIL_UNIT=m node learn/trail.js lake
   npm --prefix learn run check
   ```

3. Compare `ridge 12 km` with `ridge 7.5 mi`. Which input changed? Which working directory does each invocation report?
4. Find the first application frame and its caller in the unsupported-unit error. Explain why the syntax check still passes. Retry the lake command with `TRAIL_UNIT=km`.

## Investigate dispatch

```text
Terminal or scheduler → dispatch CLI → load manifest → JSON or printer label
```

The job ships with `exercise/loads.json`. Operators select a hub with `HUB` and request a printed label with `--label`. Each successful run must exit 0 and write one JSON object or one label to stdout.

### Reproduce one failure

Start with `daily` as a control. Run each command from the lab directory. The parentheses keep directory changes local to that command.

| Check | Command | Expected stdout |
|---|---|---|
| daily | `(cd exercise && node dispatch.js)` | `{"hub":"north","parcels":12}` |
| label · [01](hints/issue-01/hint-1.md) | `(cd exercise && node dispatch.js --label)` | `NORTH \| 12 parcels` |
| hub · [02](hints/issue-02/hint-1.md) | `(cd exercise && HUB=south node dispatch.js)` | `{"hub":"south","parcels":7}` |
| scheduler · [03](hints/issue-03/hint-1.md) | `node exercise/dispatch.js` | Same as daily |

You can also run the daily report with `make up`. It calls `npm --prefix exercise start`.

### Test your hypothesis

1. Record whether the process exits with an error or returns the wrong value. For `ENOENT` or `ERR_MODULE_NOT_FOUND`, find the first frame in your code.
2. Predict one observation that would rule out your explanation.
3. Inspect only the input you need. For example, add `console.error({ arg: process.argv[2], type: typeof process.argv[2] })` to inspect an option on stderr. Keep stdout reserved for the result and avoid printing the whole environment.
4. Rerun the same command after one change. Compare it with the control.

For an interactive check, run `node inspect exercise/dispatch.js`. Use `next` to step and `repl` to inspect a value. Press Ctrl+C to leave the REPL, then enter `.exit` at the debugger prompt.

## Verify and clean up

1. Run `make test TEST=hub` or substitute another check ID. The raw command is `node tests/check.js hub`.
2. Run `make setup` for a clean production install, then `make verify` for all four checks. Both `make verify` and `make test` run `node tests/check.js`.
3. Cross-check the result with `(cd exercise && HUB=south node dispatch.js --label)`.

**Hints.** Select the issue number in the table for the first hint. Try one experiment before opening the next level in the same directory.

**Cleanup** is optional. `make down` confirms that no process stays running. `make reset` removes only `learn/node_modules` and `exercise/node_modules`. It preserves your edits. Run `make setup` before retrying.

## Reference · How Node launches a command

### Process inputs

| Input | Where to look | What to expect |
|---|---|---|
| Arguments | `process.argv` | The executable and script occupy the first two slots. The first user argument is a string at index 2. |
| Environment | `process.env.MODE` | A missing key gives `undefined`. With `process.env.MODE ?? 'daily'`, an empty string still counts as supplied. |
| Working directory | `process.cwd()` | A direct `node` launch keeps the caller's directory. npm runs a package script at its package root. |

### Package scripts and installation

- **Scripts.** [package.json](learn/package.json) maps script names to shell commands. `npm start -- ridge` forwards `ridge` to the start script. npm adds local executables to `PATH`.
- **Lockfile.** `npm install` can update `package-lock.json`. Commit that file so `npm ci` can reproduce the install. It replaces installed packages and rejects mismatches.
- **Production.** Runtime packages belong in `dependencies`. Deployments can omit `devDependencies`. This lab uses a local `file:` package and needs no registry.
- **Setup.** `make setup` runs `npm --prefix learn ci` and `npm --prefix exercise ci --omit=dev`.

### Modules and data files

- **Format.** `"type": "module"` selects ES modules for `.js` files. A `.cjs` file uses CommonJS. Its `module.exports` value is available as an ES default import.
- **Timing.** Static imports load before top-level code. Dynamic `await import(name)` loads a package on demand.
- **Paths.** A relative import resolves from the importing file. A relative filename passed to a filesystem call resolves from the working directory. A URL such as `new URL('./trails.json', import.meta.url)` names a file beside the module.
