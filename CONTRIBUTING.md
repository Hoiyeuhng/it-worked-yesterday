# Add one independent incident

Start from an up-to-date main in a new worktree on a `codex/lab/NNN-topic` branch. Copy [the template](templates/exercise/README.md) into `labs/NNN-topic`. Keep every exercise file under that directory. Link the guide from the project catalog so learners can enter the new directory directly.

The picker lists folders named `NNN-topic`. Add the lab to `tools/catalog.py` in the recommended order with its tool requirements. Keep the shared Make include at the end of the lab Makefile. Run `python3 tools/test_flow.py` to check the picker and completion rules. Put copyable setup and test commands near the top of each README. Explain which commands stay in the foreground and how to stop them.

1. Pick an observable contract. Write a small healthy example with a different business case and explain its moving parts. Provide a configuration experiment and a concrete expected result.
2. Build the incident directly in its initial learner state. Commit no corrected intermediate version, answer key or revealing fixture names. Keep mistakes independent where useful. Write guides, hints, code comments and command output in English.
3. Implement `make setup learn`, `make up`, `make test`, `make verify`, `make down` and `make reset`. Document raw equivalents, persistence and ports. Never delete learner edits. Add safe, scoped teardown on failure.
4. Supply a symptom check for each issue and at least one control. `make ci` must verify the healthy example and the precise initial symptom set, returning zero only for that contract. Missing tools, an unreachable daemon and arbitrary exceptions must fail CI. Run CI on a disposable checkout. Learner verification must fail until behavior is restored.
5. Put each hint level in its own file. Keep your reference explanation and `fix.patch` outside the practice checkout. Start with investigation and evidence. Explain the mechanism, minimal change, alternatives, verification and prevention. Patches use paths relative to this project, starting with `a/labs/` and `b/labs/`.

## Check a submission

From the project directory, run `python3 tools/check.py`. Run `make ci` in the new lab. Repeat setup and teardown. Save your reference patch as `../fix.patch` beside a disposable checkout. From the root of that checkout, verify it against the initial exercise.

```sh
lab=001-node-fundamentals
git apply --check ../fix.patch
git apply ../fix.patch
cd "labs/$lab"
make setup
# Start any required services according to the guide.
make verify
make down
```

Report the platform, commands, expected failure count, clean and fixed results, and untested paths in the PR. Keep the title, diff and PR body free of answers. Do not merge exercise PRs automatically. Use synthetic fixtures and local resources. Do not commit machine paths, identity details or credentials.

## Run the curriculum checks

In a disposable checkout, from the project directory, run `sh tools/ci.sh`. This is the entry point for the entire suite. Install the tools needed by the labs in the checkout first. [GitHub Actions](.github/workflows/labs.yml) runs the same script on pull requests. You can also start the workflow manually.
