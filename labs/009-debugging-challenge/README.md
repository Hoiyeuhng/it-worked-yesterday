# 009 · Final challenge — Archive Desk

3/5 · 60 minutes · Git, Node.js 22+, npm 10+, Make, Docker, Compose v2+, curl

## The release window

A library is about to send its public catalog to a preservation service. The latest checkout will not produce a usable release. A colleague also saw the wrong documents in a preview. Get a clean build running, restore correct reads and prove the exported manifest matches the catalog. You have one hour. Keep the existing routes, data and release commands.

```text
Client → 127.0.0.1:18909 → API :8080 → PostgreSQL
                            ↓                ↓
                      JSON / SHA-256     catalog volume
```

There are nine issues. Some block the release pipeline. Others can be investigated using isolated requests before the full stack runs. The incident is self-contained. No external accounts, cloud resources or prior lab branches are needed. Use a local Docker engine. Reserve port 18909 and allow time for the first npm install and image downloads.

## TL;DR

- **Learn** Combine Git, Node.js, TypeScript, Docker and PostgreSQL evidence under a time limit.
- **Do** Restore a library catalog release and its export within 60 minutes.
- **Test** Check the build, startup, catalog queries and exported digests over HTTP.

## Setup and tests

```sh
make learn
make setup
make up
make test
```

Run the commands separately. Continue with `make test` even if startup fails. After repairing `exercise/`, run `make verify` for the live checks. Finish with `make down`.

## Warm up before the clock

Run commands from this lab. `learn/preview.mjs` opens a loopback listener on a free port, requests its shelf and closes it. Read the handler. Predict which part of the response changes when the process receives a new setting.

```sh
make learn
SECTION=art node learn/preview.mjs
SECTION=empty node learn/preview.mjs
git status --short
git rev-parse --short HEAD
git log -1 --stat -- .
make setup
```

Expect 200 with Piano and Flute, 200 with Ink, then a 404 with an empty list. Each invocation starts a fresh process. Setup runs `npm --prefix exercise ci --include=dev` and starts just PostgreSQL with `docker compose -f exercise/compose.yaml up -d --wait store`. The database initializes from `seed.sql` on first use. Later restarts retain its volume.

## Run the incident

Start `make timer` in a second terminal if useful. This local countdown never stops services or modifies work. Ctrl+C ends the timer. Try 10 minutes to reproduce and classify, 40 to investigate and 10 to verify. Keep a note of each hypothesis, the evidence that ruled out an alternative and the smallest change you made.

```sh
make up
make logs
make test
make test TEST=search
```

Treat a nonzero status as evidence. Run the next command even if startup fails. `make up` runs `docker compose -f exercise/compose.yaml up -d --build --wait`. Inspect `docker compose -f exercise/compose.yaml ps -a` and `docker compose -f exercise/compose.yaml logs --tail 60`. A failure before a container exists has no container log. Capture the first meaningful diagnostic in the build output.

The harness (`node tests/check.mjs` or `node tests/check.mjs search`) probes build stages, a short-lived local process, the Compose network and small in-memory fixtures independently. It compiles local probes into `exercise/dist/`. Treat that directory as disposable. Its presence does not prove a release succeeded. Tests use different documents from the live database. A passing `control` indicates the basic list works.

| Issue · test ID | Acceptance criterion |
| --- | --- |
| 01 · build | A clean `npm --prefix exercise run build` produces the release. |
| 02 · image | The image build environment can check the TypeScript source. |
| 03 · start | The production command serves `/live` with HTTP 200. |
| 04 · store | The configured database accepts connections from the Compose network. |
| 05 · scope | `/info` identifies the `public` collection. |
| 06 · lookup | `/documents/12` returns Evening Map. Missing ID 999 returns 404. |
| 07 · drafts | `/documents?published=false` returns 12 and 17. The true view returns 10. |
| 08 · search | `/documents?q=CanAl` returns 10 and 17. Filtering by draft as well leaves 17. |
| 09 · manifest | `/manifest` returns one object per document in ID order, each with numeric `id` and the lowercase SHA-256 hex digest of its UTF-8 title in `sha256`. |

## Collect evidence

`exercise/package.json` defines the release commands. `Dockerfile` packages them. `compose.yaml` connects the two processes. `src/server.ts` owns the HTTP and SQL boundaries. `src/catalog.ts` owns the transformations. Keep corrections in the source and deployment files. Preserve the tests and seed data.

- Compare `npm --prefix exercise run check`, `npm --prefix exercise run build` and `docker compose -f exercise/compose.yaml build api`. Record the last completed step. Distinguish a host process from a container.
- Compare effective configuration with the caller's expectations. Inspect only relevant non-secret fields. Use `docker compose -f exercise/compose.yaml exec store psql -U desk -d records -c 'SELECT id, collection, published FROM documents ORDER BY id'` to establish a storage control.
- Pick your own two probes. For example, `console.error({ path: url.pathname, count: rows.length })` after a query measures how far a request got. Inspect `typeof` and `Array.isArray` on both sides of one transformation. Never dump a whole environment or record. With compiled output available, try `node --inspect-brk --enable-source-maps exercise/dist/server.js` for a local startup probe. The host process has no Compose DNS. Stop with Ctrl+C.
- Review `git diff -- exercise` and `git diff --check` after each improvement. Keep a record of the starting SHA. If you make small local commits, use `git diff START_SHA -- exercise` to review the complete change.

Each row maps to a separate hint ladder. Start with `hints/issue-01/hint-1.md` for row 01. Try one experiment before opening the next level. Stop when you can predict what you will observe.

## Prove recovery

```sh
make verify
base=http://127.0.0.1:18909
curl -i "$base/live"
curl -i "$base/documents"
curl -i "$base/documents?q=CanAl&published=false"
curl -i "$base/manifest"
make down
make setup
make verify
make down
```

Verification runs the isolated checks, rebuilds and starts Compose, then runs `node tests/http.mjs` against the live HTTP API. Expect all checks green and the unfiltered public IDs 10, 12 and 17. Explain how you ruled out a stale local build. Name one check you would add before the next release.

`make down` removes this project's containers and network. Run setup again before testing. `make reset` also deletes the `iwy009-archive` catalog volume, local Compose-built image and `exercise/node_modules` and `exercise/dist`. It preserves source edits. Run only one copy of this lab on an engine at a time. When finished, use the [project guide](../../README.md#when-you-get-stuck) to read the separate investigation.
