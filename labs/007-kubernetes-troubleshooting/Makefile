.PHONY: setup learn up logs test verify down reset ci drill

setup learn up logs down reset ci:
	@python3 tests/lab.py $@

test:
	@python3 tests/lab.py test "$(TEST)"

drill:
	@python3 tests/lab.py drill "$(CASE)"

verify: test
include ../../tools/lab.mk
