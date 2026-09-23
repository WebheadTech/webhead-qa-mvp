#!/usr/bin/env sh
set -eu
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
PROJECT_DIR=$(dirname "$SCRIPT_DIR")
PYTHONPATH="$PROJECT_DIR/src" python3 -m webhead_sharepoint.cli --mock --reset-mock --once
