# It Worked Yesterday

**Learn to debug by fixing things that actually break.**

Yesterday's run was green. Today, a new checkout fails. What changed, and how would you prove it?

These short, local incidents are for developers and infrastructure engineers who already program but want to get better at investigating unfamiliar systems. Work through a healthy example first. Then diagnose a different application with symptoms you can reproduce. Every fix should come with evidence and a way to catch the same regression.

[Prerequisites](docs/prerequisites.md) · [Learning path](docs/learning-path.md) · [Investigation guide](docs/debugging-methodology.md)

## Your first run

With Make, Python 3 and VS Code installed, start at the Git root. On Linux, make sure `code` is on your PATH.

```sh
make start
```

Enter a number such as `1` to open that lab folder and its `README.md` in VS Code. Run the commands under **Setup and tests** in the integrated terminal. The first test run should reveal the symptoms. Edit `exercise/` and run `make verify` to check your changes.

You can also open any [lab folder](labs/) directly. Each lab is independent.

## Practice order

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

From this project directory, use `cd labs/<directory>` for any row. The order is a suggestion. Each lab is independent. Levels describe the scope of the investigation, from a single process to an application stack.

## When you get stuck

Inside the lab, read `hints/issue-01/hint-1.md`. Run one experiment before moving to `hint-2.md`, then `hint-3.md`. Pick the issue number that matches the guide. Hints are optional.

Once `make verify` passes, rerun the command that first exposed the problem. Explain which observation ruled out your other hypotheses and how you would catch a regression.

See the [contributor guide](CONTRIBUTING.md) for CI checks and the [exercise template](templates/exercise/README.md) for adding a lab.
