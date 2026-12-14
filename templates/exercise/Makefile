.PHONY: setup learn up test verify down reset ci
setup learn up down reset ci:
	@sh tests/run.sh "$@"
test:
	@sh tests/run.sh test "$(TEST)"

verify: test
include ../../tools/lab.mk
