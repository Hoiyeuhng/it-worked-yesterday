.PHONY: setup learn up logs test verify down reset ci

setup learn up logs reset ci:
	@python3 tests/run.py $@

test:
	@python3 tests/run.py test "$(TEST)"

down:
	@echo "No services are running. Local Terraform state is preserved."

verify: test
include ../../tools/lab.mk
