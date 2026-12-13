.PHONY: setup learn up test verify down reset ci
setup learn up down reset ci:
	@sh tests/run.sh "$@"
test verify:
	@sh tests/run.sh test "$(TEST)"
