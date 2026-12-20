#!/bin/sh
# Throwaway copy of the site for a security scan. It has its own empty database with samples.
# It listens only on Docker's internal address, so other machines on the network cannot reach it.
set -e
cd "$(dirname "$0")/.."
export DATA_DIR="${1:?give an empty folder for the throwaway data}"
export PORT=4610 HOST="$(docker network inspect bridge --format '{{(index .IPAM.Config 0).Gateway}}')"
export SITE_ORIGIN="http://host.docker.internal:$PORT"
node scripts/seed.ts
exec node src/server.ts
