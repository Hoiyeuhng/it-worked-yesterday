SHELL = /bin/sh
TEAM ?= Museum
.PHONY: setup learn up logs test verify down reset ci

setup:
	@docker version >/dev/null
	@node -e 'if (process.versions.node.split(".")[0] < 22) process.exit(1)'

learn: setup
	sh tests/resources.sh stop iwy004-notice
	sh tests/resources.sh volume
	docker build --label iwy.lab=004 -t iwy004-notice:local learn
	docker run -d --name iwy004-notice --label iwy.lab=004 --publish 127.0.0.1:18414:8080 --mount type=volume,src=iwy004-visits,dst=/state --env "TEAM=$(TEAM)" iwy004-notice:local
	node tests/check.mjs learn "$(TEAM)"

up: setup
	sh tests/resources.sh stop iwy004-dispatch
	docker build --label iwy.lab=004 -t iwy004-dispatch:local exercise
	sh exercise/run.sh

logs:
	docker logs iwy004-dispatch

test verify:
	node tests/check.mjs exercise "$(TEST)"

down:
	sh tests/resources.sh stop iwy004-notice
	sh tests/resources.sh stop iwy004-dispatch

reset: down
	@echo 'Removing the lab notice counter and two local image tags. Source edits are preserved.'
	sh tests/resources.sh reset

ci:
	@set -eu; trap '$(MAKE) down' EXIT; $(MAKE) learn; $(MAKE) up; node tests/check.mjs ci
