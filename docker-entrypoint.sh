#!/bin/sh
set -eu

cd /app

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is required" >&2
  exit 1
fi

if [ "${RUN_MIGRATIONS:-true}" != "false" ]; then
  ./node_modules/.bin/prisma migrate deploy
fi

exec node dist/src/main
