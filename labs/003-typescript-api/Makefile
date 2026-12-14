.PHONY: setup learn up build check test verify ci down reset
setup:
	npm --prefix learn ci --no-audit --no-fund
	npm --prefix exercise ci --no-audit --no-fund
check:
	npm --prefix learn run check
	npm --prefix exercise run check
learn:
	npm --prefix learn run build
	npm --prefix learn start
build:
	npm --prefix exercise run build
up: build
	npm --prefix exercise start
test: build
	node tests/check.mjs "$(TEST)"
ci: setup check build
	npm --prefix learn run build
	node tests/check.mjs --baseline
down:
	@echo 'Stop the foreground server with Ctrl+C in its terminal.'
reset:
	@echo 'Removing local node_modules and compiled dist folders only. Stop foreground servers first.'
	rm -rf learn/node_modules exercise/node_modules learn/dist exercise/dist

verify: test
include ../../tools/lab.mk
