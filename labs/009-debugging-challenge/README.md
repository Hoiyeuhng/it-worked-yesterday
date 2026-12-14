# 009 · Final challenge — Archive Desk

3/5 · 60 minutes · Git, Node.js 22+, npm 10+, Make, Docker, Compose v2+ with `--wait` and `--wait-timeout`, curl

A library is about to send its public catalog to a preservation service. The latest checkout fails to produce a release, and a colleague saw the wrong documents in a preview. Keep the existing routes, data and release commands.

## TL;DR

- **Learn** Combine Git, Node.js, TypeScript, Docker and PostgreSQL evidence.
- **Do** Restore the catalog and its export within one hour.
- **Test** Check the build, startup, catalog queries and exported digests over HTTP.

## Setup and tests

Use a local Docker engine and run only one copy of this lab per engine. Reserve port 18909. Allow extra time for the first npm install and image downloads.

Run these commands **one at a time** from the lab directory. Continue to `make test` even if `make up` fails.

```sh
make learn
make setup
make up
make test
```

1. Expect the preview to work and setup to start PostgreSQL.
2. Record the first build diagnostic. The tests can expose other issues even before the API starts.
3. Edit only `exercise/`. Preserve the tests and seed data. Run `make verify` to check the live release.
4. Finish with `make down`.

## Warm up before the clock

Read `learn/preview.mjs`. Each run opens a loopback listener on a free port, requests one shelf and closes it. Predict the result of changing `SECTION`.

```sh
make learn
SECTION=art node learn/preview.mjs
SECTION=empty node learn/preview.mjs
```

Expect 200 with Piano and Flute, 200 with Ink, then 404 with an empty list.

Record your starting commit and any existing edits.

```sh
git status --short
git rev-parse --short HEAD
git log -1 --stat -- .
```

For a timed run, start `make timer` in another terminal. Ctrl-C ends only the countdown.

## First 10 minutes · Classify the failures

```text
Client → 127.0.0.1:18909 → API :8080 → PostgreSQL
                            ↓                ↓
                      JSON / SHA-256     catalog volume
```

1. Check which containers exist. A failure before container creation leaves no container log. Keep the first meaningful diagnostic from `make up`.

   ```sh
   docker compose -p iwy009-archive -f exercise/compose.yaml ps -a
   make logs
   ```

2. Compare the results of `make test` with the table. A passing `control` means the unfiltered fixture list works.
3. Pick a single test with `make test TEST=search`. Substitute any ID below.

### Nine acceptance criteria

| Issue · test ID | Expected result |
| --- | --- |
| [01](hints/issue-01/hint-1.md) · build | A clean `npm --prefix exercise run build` produces the release. |
| [02](hints/issue-02/hint-1.md) · image | The image build environment can check the TypeScript source. |
| [03](hints/issue-03/hint-1.md) · start | The production command serves `/live` with HTTP 200. |
| [04](hints/issue-04/hint-1.md) · store | The configured database accepts connections from the Compose network. |
| [05](hints/issue-05/hint-1.md) · scope | `/info` identifies the `public` collection. |
| [06](hints/issue-06/hint-1.md) · lookup | `/documents/12` returns Evening Map. Missing ID 999 returns 404. |
| [07](hints/issue-07/hint-1.md) · drafts | `/documents?published=false` returns 12 and 17. The true view returns 10. |
| [08](hints/issue-08/hint-1.md) · search | `/documents?q=CanAl` returns 10 and 17. Filtering by draft as well leaves 17. |
| [09](hints/issue-09/hint-1.md) · manifest | `/manifest` returns one object per document in ID order. Each object has a numeric `id` and the lowercase SHA-256 hex digest of its UTF-8 title in `sha256`. |

**Isolated checks** use a short-lived host process, the Compose network and in-memory documents that differ from the live catalog. The harness compiles probes into `exercise/dist/`. Those files alone cannot prove the release built successfully.

## Next 40 minutes · Test hypotheses

Record one hypothesis, the observation that would rule it out and the smallest change you tried. Pick the relevant investigation below.

### Build and startup

Read `exercise/package.json` for the release commands and `exercise/Dockerfile` for the build stages. Compare the last completed step on the host and in the image.

```sh
npm --prefix exercise run check
npm --prefix exercise run build
docker compose -p iwy009-archive -f exercise/compose.yaml build api
```

With compiled output available, run `PORT=0 node --inspect-brk=127.0.0.1:0 --enable-source-maps exercise/dist/server.js`. Attach to the printed debugger URL and resume. Node picks a free HTTP port. The host process has no Compose DNS. Stop with Ctrl-C.

### Network and storage

Follow the configuration in `exercise/compose.yaml` into `exercise/src/server.ts`. Compare only relevant non-secret fields. Establish what the database contains independently of the API.

```sh
docker compose -p iwy009-archive -f exercise/compose.yaml exec store \
  psql -U desk -d records -c 'SELECT id, collection, published FROM documents ORDER BY id'
```

### Requests and transformations

- After a query, try `console.error({ path: url.pathname, count: rows.length })`. Never dump a whole environment or record.
- Inspect `typeof` and `Array.isArray` on both sides of one transformation in `exercise/src/catalog.ts`.
- Review `git diff -- exercise` and `git diff --check` after each change. If you committed locally, use `git diff START_SHA -- exercise` with the starting commit you recorded.

**Hints.** Select an issue number in the table to open the first hint. Try one experiment before reading the next hint in the same directory.

## Last 10 minutes · Prove recovery

1. Run the isolated checks, rebuild the stack and exercise the live API. `make verify` performs all three in order.

   ```sh
   make verify
   base=http://127.0.0.1:18909
   curl -i "$base/live"
   curl -i "$base/documents"
   curl -i "$base/documents?q=CanAl&published=false"
   curl -i "$base/manifest"
   ```

2. Expect all checks to pass. Confirm the unfiltered public IDs are 10, 12 and 17. Compare the manifest against those documents.
3. Recreate the containers and verify again.

   ```sh
   make down
   make setup
   make verify
   make down
   ```

Explain how you ruled out a stale build. Name one regression check you would add before the next release.

## Command reference and cleanup

| Command | What it does |
| --- | --- |
| `make setup` | Runs `npm --prefix exercise ci --include=dev`, validates Compose and starts only `store`. PostgreSQL loads `seed.sql` on first use. |
| `make up` | Runs `docker compose -p iwy009-archive -f exercise/compose.yaml up -d --build --wait --wait-timeout 60`. |
| `make logs` | Shows the last 60 log lines per container. |
| `make test` | Runs `node tests/check.mjs`. Append a test ID such as `search` for one isolated check. |
| `make verify` | Runs the isolated checks, `make up`, then `node tests/http.mjs`. |
| `make down` | Removes this project's containers and network. Keeps the catalog volume. Run setup before testing again. |
| `make reset` | **Also deletes the catalog volume**, the local Compose-built image, `exercise/node_modules` and `exercise/dist`. Preserves source edits. |
