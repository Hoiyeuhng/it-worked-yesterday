# Include last so each lab keeps its original default target.
include ../../Makefile

.PHONY: doctor
doctor: check-python
	@python3 -u ../../tools/doctor.py

setup: doctor

# Make ignores failed prerequisites under -i. Never save progress in that mode.
short_flags := $(filter-out --%,$(firstword $(MAKEFLAGS)))
verify:
ifneq ($(TEST),)
	@echo "Run make verify without TEST to complete the lab."
else ifneq ($(findstring i,$(short_flags)),)
	@echo "Errors were ignored. Run make verify without -i to record progress."
else
	@python3 ../../tools/start.py complete
endif
