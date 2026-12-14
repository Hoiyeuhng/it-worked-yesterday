SHELL = /bin/sh
LEARN = docker compose -p iwy005-learn -f learn/compose.yaml
APP = docker compose -p iwy005-seats -f exercise/compose.yaml
.PHONY: setup learn up logs test verify down reset ci

setup:
	$(LEARN) config --quiet
	$(APP) config --quiet

learn:
	$(LEARN) up -d --build --wait --wait-timeout 90
	node tests/check.mjs learn

up:
	$(APP) up -d --build

logs:
	$(APP) logs --tail=35

test:
	node tests/check.mjs exercise "$(TEST)"

down:
	$(LEARN) down
	$(APP) down

reset:
	@echo 'Removing both Lab 005 Compose stacks and their records volumes, including visits and seat data. Source edits remain.'
	$(LEARN) down --volumes
	$(APP) down --volumes

ci: setup
	@set -eu; trap '$(MAKE) down' EXIT; $(MAKE) learn; $(MAKE) up; node tests/check.mjs ci

verify: test
include ../../tools/lab.mk
