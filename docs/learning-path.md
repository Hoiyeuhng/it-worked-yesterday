# A route through the incidents

The [catalog](../README.md#practice-order) groups the labs by skill. Use the same lab numbers in `make start` from the repository root or any lab. Enter `1` for the first lab. After a successful `make verify`, use `make list` to see your progress or `make start` to choose the next lab.

| Labs | What to trace | Question to answer |
| --- | --- | --- |
| 001 → 004 → 005 | Shell, container, network and storage | Which process reads the configuration, and where does it resolve a hostname? |
| 002 → 003 | A value, an asynchronous call and an HTTP response | At which step does the value or its type change? |
| 006 → 008 → 007 | Desired state, dependency failures and recovery | How does the system decide where to send traffic and what to restart? |
| 009 | An end-to-end release | Can you reproduce and explain the incident without your notes? |

Allow 60 minutes for Lab 009. Reserve the last ten minutes for repeating your original reproduction and describing any remaining risk.

## Practice deliberately

1. Run the working example. Predict what will happen when you change one documented input, test it, then restore it.
2. Reproduce the failure in the exercise. Write down two possible explanations.
3. Run one command that distinguishes them. Keep an edit only if it produces the predicted improvement.
4. After verification, close the guide. Explain the cause, the deciding observation and one regression test. If you needed a hint, repeat that step tomorrow from a fresh copy.

## Keep attempts separate

From the lab directory, review just this lab’s changes before committing.

```sh
git status --short -- .
git diff --stat -- .
git diff -- exercise
git add -p -- exercise
git diff --cached -- .
```

Switching directories preserves your edits. To retry in a fresh copy, record the starting commit with `git rev-parse HEAD` before you begin. Later, from the repository root, replace `START_SHA` with that commit in `git worktree add --detach ../another-attempt START_SHA`.
