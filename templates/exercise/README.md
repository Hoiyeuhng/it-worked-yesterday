# NNN · Short topic

1/5 · 20–30 min · Tool versions

## Scenario

Describe the caller, one expectation and the symptom in two sentences.

## TL;DR

- **Learn** Name the skill the learner will practice.
- **Do** State the incident and the goal in one sentence.
- **Test** Describe the observable results that prove recovery.

## Setup and tests

Adapt these commands to the lab. Mention any second terminal or manual stop required.

```sh
make setup
make learn
make up
make test
```

Explain how to apply edits, run `make verify` and stop any services.

## Learn

Explain one mechanism, a minimal syntax example, an analogy and its limit. Show a typical error, where to read it and what it proves.

## Working example

Name the files under `learn/`. Provide install, launch, one request or input, expected output, a configuration experiment, teardown and restart. Show raw commands beside Make targets.

## Investigation

Draw the request path in English. Give a different scenario under `exercise/`. List observed symptoms, numbered checks, exact reproduction, acceptance criteria and one useful control. Ask the learner to choose where to probe, record a hypothesis and decide what would refute it.

## Verification and cleanup

Document `make test TEST=name` and `make verify`. Map symptom IDs to `hints/issue-NN/hint-1.md` through `hint-3.md` without showing their contents. State what survives down and precisely what reset removes. Link to the project guide for post-exercise review.
