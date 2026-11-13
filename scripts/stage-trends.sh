#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
stage=$(mktemp -d "${TMPDIR:-/tmp}/devloot-trends.XXXXXXXX")
trap 'if [ -n "$stage" ]; then rm -rf -- "$stage"; fi' EXIT
cp deploy/trends/Dockerfile deploy/trends/package.json deploy/trends/package-lock.json "$stage/"
./node_modules/.bin/esbuild server/trend-main.ts --bundle --platform=node --target=node24 \
  --format=esm --external:fastify --outfile="$stage/trend-main.mjs"
printf '%s\n' "$stage"
stage=''
