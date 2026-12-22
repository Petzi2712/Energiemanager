# In Status und Sicherung das zuletzt erfolgreich aktivierte Projekt verwenden.
if [[ -f .sysdatiq-updates/state.json ]]; then
  active_project=$(python3 - <<'PY'
import json, re
from pathlib import Path
state=json.loads(Path(".sysdatiq-updates/state.json").read_text(encoding="utf-8"))
name=state["active"]["name"]
if state.get("switching") or not re.fullmatch(r"[a-z0-9][a-z0-9_-]*",name):
    raise SystemExit("Umschaltung noch nicht abgeschlossen. Update-Helfer prüfen.")
print(name)
PY
  )
  export COMPOSE_PROJECT_NAME="$active_project"
fi
