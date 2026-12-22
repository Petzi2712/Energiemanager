#!/usr/bin/env bash
# Sicherung auf einem getrennten, verschlüsselten Datenträger ablegen.
set -euo pipefail
umask 077
target=$(realpath -m "${1:?Neues Sicherungsverzeichnis angeben}")
cd "$(dirname "$0")/.."
source scripts/active-project.sh
[[ $target != "$PWD"/* ]] || { echo "Ziel außerhalb des Projekts wählen"; exit 1; }
mkdir "$target"
docker compose ps --status running --services | grep -qx api
docker compose ps --status running --services | grep -qx storage
docker compose stop api
trap 'docker compose start storage api' EXIT
docker compose stop storage
docker compose exec -T db sh -ec 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$target/database.dump"
for service in storage api; do
  path=/data
  if [[ $service == api ]]; then path=/app/keys; fi
  docker run --rm --volumes-from "$(docker compose ps -aq "$service")":ro postgres:17-bookworm tar -C "$path" -cf - . > "$target/$service.tar"
done
cp compose.yaml "$target/"
if [[ -f .sysdatiq-updates/state.json ]]; then
  python3 -c 'import json; print(json.load(open(".sysdatiq-updates/state.json"))["active"]["version"])' > "$target/revision"
else
  git rev-parse HEAD > "$target/revision" 2>/dev/null || grep "<Version>" backend/Energy.Api.csproj > "$target/revision"
fi
docker compose images --format json > "$target/images.json"
(cd "$target"; sha256sum database.dump storage.tar api.tar compose.yaml revision images.json > SHA256SUMS)
date -u +%FT%TZ > "$target/completed"
