# A route through the incidents

Run `make start` from the project directory and enter `1` to open Lab 001 in VS Code. Follow the setup, test and cleanup instructions in its README. Run `make start` again to choose another lab, or open any folder from the [catalog](../README.md#practice-order).

1. **001 → 004 → 005**. Follow a process from your shell into an image, then across a network to storage. At each step, predict the working directory, the effective environment and who resolves a hostname. Draw the path a request takes.
2. **002 → 003**. Trace one input through a transformation, an asynchronous boundary and an HTTP response. Before each run, predict its runtime type, return value and failure path.
3. **006 → 008 → 007**. Compare desired and observed state. Ask what should happen if the dependency is unavailable, what should happen to traffic and who restarts the process.
4. **009**. Put the notes away. Take 60 minutes with a terminal and local documentation. Reserve the last ten minutes to repeat your original reproduction and describe any remaining risk.

## Practice deliberately

First run the healthy example. Change one documented input, predict a result, observe it and restore the input. On the separate exercise, capture the first failure and write down two possible explanations. Use a command that distinguishes them before editing. Keep a small change only if it produces the predicted improvement.

From the current lab, use `git status --short -- .`, `git diff --stat -- .` and `git diff -- exercise` to isolate your work from other labs. Stage a single hypothesis with `git add -p -- exercise`. Read `git diff --cached` before a local commit. Changing directories preserves edits, including work in progress. To retry without overwriting work, record the starting commit with `git rev-parse HEAD` and later run `git worktree add --detach ../another-attempt START_SHA` from the Git root.

After verification, close the guide. Can you explain the mechanism, show the deciding observation and propose one test that would have caught it? If you used a hint, repeat that step tomorrow from a fresh copy.
