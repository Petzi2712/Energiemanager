#!/usr/bin/env bash
# Lokale, auf technische Prüfergebnisse beschränkte Supportvorschau.
set -euo pipefail
backup=$(realpath -m "${1:?Letztes Sicherungsverzeichnis angeben}")
cd "$(dirname "$0")/.."
source scripts/active-project.sh
result=0
printf 'sysDATIQ Systemprüfung %s\n' "$(date -u +%FT%TZ)"
for service in web api db storage mail; do
  id=$(docker compose ps -q "$service")
  if [[ -z $id ]]; then
    echo "$service fehlt"
    result=1
    continue
  fi
  state=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$id")
  printf '%s %s\n' "$service" "$state"
  [[ $state == healthy || $state == running ]] || result=1
done
if [[ -f $backup/completed && -f $backup/SHA256SUMS ]]; then
  age=$(( $(date +%s) - $(date -d "$(cat "$backup/completed")" +%s) ))
  printf 'Sicherung vor %d Minuten\n' "$((age / 60))"
  ((age>=0 && age<=86400)) || result=1
else
  echo 'Vollständige Sicherung fehlt'
  result=1
fi
docker compose exec -T db df -Pm /var/lib/postgresql/data | awk 'NR==2 {print "Datenbanklaufwerk frei", $4, "MiB"}'
count=$(docker compose exec -T db sh -ec 'psql -At -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
SELECT count(*) FROM "ReminderDispatches" WHERE "Status" IN ('Unclear','Failed');
SQL
)
printf 'Zu prüfende Versandaufträge %s\n' "$count"
[[ $count == 0 ]] || result=1
exit "$result"
