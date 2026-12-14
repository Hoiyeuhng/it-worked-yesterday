root := $(dir $(lastword $(MAKEFILE_LIST)))

.PHONY: start list check-python
start list: check-python
	@python3 "$(root)tools/start.py" "$@"

check-python:
	@command -v python3 >/dev/null || { echo "Install Python 3.9+ and put python3 on PATH."; exit 1; }
	@python3 -c 'import sys; sys.exit(0 if sys.version_info >= (3, 9) else "Please upgrade to Python 3.9 or later.")'
