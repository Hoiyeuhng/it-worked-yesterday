root := $(dir $(lastword $(MAKEFILE_LIST)))

.PHONY: start list
start list:
	@python3 "$(root)tools/start.py" "$@"
