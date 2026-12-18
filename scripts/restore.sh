#!/usr/bin/env bash
# Nur neues Compose-Projekt, eigene Ports und separat bereitgestellte Konfiguration.
set -euo pipefail
source_dir=$(realpath "${1:?Sicherungsverzeichnis angeben}")
project=${2:?Neuen Projektnamen angeben}
cd "$(dirname "$0")/.."
[[ $project =~ ^[a-z][a-z0-9-]+$ && -f $source_dir/completed ]]
(cd "$source_dir"; sha256sum -c SHA256SUMS)
export COMPOSE_PROJECT_NAME=$project REMINDERS_WORKER_ENABLED=false
existing=$(docker volume ls -q --filter "label=com.docker.compose.project=$project")
[[ -z $existing && -z $(docker compose ps -aq) ]] || { echo "Projekt ist nicht leer."; exit 1; }
for volume in postgres_data data_keys blob_data mail_data; do
  if docker volume inspect "${project}_$volume" >/dev/null 2>&1; then echo "Volume bereits vorhanden."; exit 1; fi
done
docker compose up -d --wait db
docker compose exec -T db sh -ec 'pg_restore --no-owner --no-acl --exit-on-error -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "$source_dir/database.dump"
docker compose exec -T db sh -ec 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
UPDATE "ReminderDispatches" SET "Status"='Unclear', "Version"="Version"+1,
"LastError"='Wiederherstellung – Versand vor erneuter Auslösung prüfen'
WHERE "Status" IN ('Pending','Retry','Sending');
SQL
for service in storage api; do
  volume=blob_data
  if [[ $service == api ]]; then volume=data_keys; fi
  docker volume create --label "com.docker.compose.project=$project" --label "com.docker.compose.volume=$volume" "${project}_$volume" >/dev/null
  docker run --rm -i -v "${project}_$volume:/restore" postgres:17-bookworm tar -C /restore -xf - < "$source_dir/$service.tar"
done
docker compose up -d --wait
echo 'Wiederhergestellt. Erinnerungsdienst bis zur manuellen Prüfung deaktiviert lassen.'
