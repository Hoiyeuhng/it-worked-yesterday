SHELL = /bin/sh
COMPOSE = docker compose -p iwy009-archive -f exercise/compose.yaml
.PHONY: setup learn up logs test verify down reset ci timer
setup:
	npm --prefix exercise ci --include=dev --no-audit --no-fund
	$(COMPOSE) config --quiet
	$(COMPOSE) up -d --wait --wait-timeout 60 store
learn:
	node learn/preview.mjs
up:
	$(COMPOSE) up -d --build --wait --wait-timeout 60
logs:
	$(COMPOSE) logs --tail 60
test:
	node tests/check.mjs "$(TEST)"
ifneq ($(TEST),)
verify: test
else
verify: release-check
.PHONY: release-check
release-check: test
	$(MAKE) up
	node tests/http.mjs
endif
down:
	$(COMPOSE) down
reset:
	@echo "Removing the iwy009-archive stack, catalog volume, local service image and exercise dependencies/build. Source edits remain."
	$(COMPOSE) down -v --rmi local
	rm -rf exercise/node_modules exercise/dist
ci:
	@set -eu; trap '$(MAKE) down' EXIT; $(MAKE) setup; node tests/check.mjs --baseline
timer:
	node tests/timer.mjs

include ../../tools/lab.mk
