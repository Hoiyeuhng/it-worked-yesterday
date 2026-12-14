.PHONY: setup learn up test verify ci logs down reset
setup:
	node --check learn/server.mjs
	node --check exercise/server.mjs
learn:
	node run.mjs learn
up:
	node run.mjs exercise
test:
	node tests/check.mjs "$(TEST)"
ci: setup
	node tests/check.mjs --baseline
logs:
	@echo 'Structured logs stream to the foreground terminal.'
down:
	@echo 'Enter drain in the running terminal to send SIGTERM to its own child.'
reset:
	@echo 'Enter quit in the running terminal and restart to clear its in-memory ledger. No files are changed.'

verify: test
include ../../tools/lab.mk
