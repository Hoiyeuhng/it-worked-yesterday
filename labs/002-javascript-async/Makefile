.PHONY: setup learn up test verify down reset ci
setup:
	node --check learn/reading.mjs
	node --check exercise/bulletin.mjs
learn:
	node learn/reading.mjs
up:
	node exercise/bulletin.mjs preview
test:
	node tests/check.mjs "$(TEST)"
ci: setup
	node tests/check.mjs --baseline
down:
	@echo 'Both programs exit after one batch.'
reset:
	@echo 'No generated state. Each run reloads local fixtures and preserves edits.'

verify: test
include ../../tools/lab.mk
