#!/bin/sh
# Runs when the lab's frontend container starts (the nginx image runs every script in
# /docker-entrypoint.d/). LAB_URL is set in demo-lab/compose.yml from DEMO_LAB_PORT.
echo ""
echo "=============================================================="
echo "  Demo lab is ready:  ${LAB_URL:-http://localhost}"
echo "=============================================================="
echo ""
