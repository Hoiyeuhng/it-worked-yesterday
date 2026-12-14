.PHONY: setup learn up test verify ci reset down
setup:
	npm --prefix learn ci --no-audit --no-fund
	npm --prefix exercise ci --omit=dev --no-audit --no-fund
learn:
	npm --prefix learn start -- ridge
up:
	npm --prefix exercise start
test:
	node tests/check.js "$(TEST)"
ci: setup
	node tests/check.js --baseline
down:
	@echo 'Each CLI exits after printing one report.'
reset:
	@echo 'Removing only installed packages under learn/ and exercise/.'
	rm -rf learn/node_modules exercise/node_modules

verify: test
include ../../tools/lab.mk
