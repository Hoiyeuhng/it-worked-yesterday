# It Worked Yesterday

**Learn to debug by fixing things that actually break.**

Yesterday's run was green. Today, a new checkout fails. What changed, and how would you prove it?

Each lab pairs a working example with a different application that fails in a reproducible way. Trace the failure, test a hypothesis and prove your fix.

[Prerequisites](docs/prerequisites.md) · [Learning path](docs/learning-path.md) · [Investigation guide](docs/debugging-methodology.md)

## Your first run

From the repository root, run the picker with Make and Python 3. It opens VS Code. On Linux, make sure `code` is on your PATH.

```sh
make start
```

1. Enter `1` to open Lab 001 and its README. You can also open a [lab folder](labs/) directly in your preferred editor.
2. In the lab directory, follow **Setup and tests**. Expect the working example to pass and the first exercise tests to fail.
3. Edit `exercise/`, rebuild or restart as the guide directs, then run `make verify`. Follow the lab’s cleanup steps before moving on.

## Practice order

The table follows the [recommended learning path](docs/learning-path.md). Lab numbers stay the same in folder names and `make start`, so you can jump straight to any lab.

| Lab | Directory and guide | Focus | Level / 5 | Minutes |
| --- | --- | --- | --- | --- |
| 001 | [`001-node-fundamentals`](labs/001-node-fundamentals/README.md) | Node.js CLI & npm | 1 | 20–30 |
| 004 | [`004-docker-fundamentals`](labs/004-docker-fundamentals/README.md) | Docker image & process | 2 | 25–35 |
| 005 | [`005-compose-networking`](labs/005-compose-networking/README.md) | Compose, DNS & PostgreSQL | 2 | 30–40 |
| 002 | [`002-javascript-async`](labs/002-javascript-async/README.md) | JavaScript values & promises | 2 | 25–35 |
| 003 | [`003-typescript-api`](labs/003-typescript-api/README.md) | TypeScript & Express | 2 | 30–40 |
| 006 | [`006-terraform-fundamentals`](labs/006-terraform-fundamentals/README.md) | Local Terraform state | 1–2 | 25–35 |
| 008 | [`008-application-reliability`](labs/008-application-reliability/README.md) | Failure handling & shutdown | 2–3 | 30–45 |
| 007 | [`007-kubernetes-troubleshooting`](labs/007-kubernetes-troubleshooting/README.md) | Kubernetes on kind | 2 | 30–40 |
| 009 | [`009-debugging-challenge`](labs/009-debugging-challenge/README.md) | End-to-end incident | 3 | 60 |

To work from a terminal, run `make list` to see the labs in numerical order. Open a directory with a command such as `cd labs/001-node-fundamentals`.

## When you get stuck

Match the failing check to its issue number in the lab guide. For issue 01, start with `hints/issue-01/hint-1.md`. Try one experiment before opening each subsequent hint. The labs include three hints per issue and leave the final diagnosis to you.

Once `make verify` passes, rerun the command that first exposed the problem. Explain which observation ruled out your other hypotheses and how you would catch a regression.

See the [contributor guide](CONTRIBUTING.md) for CI checks and the [exercise template](templates/exercise/README.md) for adding a lab.
