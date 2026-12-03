# Every target delegates to tasks.py so Windows (no make) and CI run the exact same commands:
#   make check            ==  python tasks.py check
PYTHON ?= python

.PHONY: install check lint test validate build serve

install:
	$(PYTHON) tasks.py install

check:
	$(PYTHON) tasks.py check

lint:
	$(PYTHON) tasks.py lint

test:
	$(PYTHON) tasks.py test

validate:
	$(PYTHON) tasks.py validate

build:
	$(PYTHON) tasks.py build

serve:
	$(PYTHON) tasks.py serve
