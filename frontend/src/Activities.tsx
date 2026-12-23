import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, date, type Audit } from "./api";
import { Badge, Field, ErrorBox } from "./ui";

type Results = {
  rows: Audit[];
  total: number;
  actions: string[];
  results: string[];
  snapshot: number;
};
const empty = {
  search: "",
  action: "",
  result: "",
  from: "",
  until: "",
  hideReads: false,
};
const limit = 50;
function boundary(day: string, next = false) {
  const d = new Date(day + "T00:00:00");
  if (next) d.setDate(d.getDate() + 1);
  return d.toISOString();
}
function load(key: string): number[] {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (Array.isArray(stored)) return stored.filter(Number.isSafeInteger);
  } catch {
    /* Storage may be disabled. */
  }
  return [];
}
export function Activities({ tenant, user }: { tenant: string; user: string }) {
  const storage = "sysdatiq.hidden-events." + user;
  const [hidden, setHidden] = useState(() => load(storage));
  const [reveal, show] = useState(false);
  const [draft, setDraft] = useState(empty);
  const [filter, apply] = useState(empty);
  const [page, setPage] = useState(1);
  const [snapshot, freeze] = useState<number>();
  const [revision, refresh] = useState(0);
  const [warning, warn] = useState("");
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (tenant) params.set("customerId", tenant);
  if (snapshot !== undefined) params.set("snapshot", String(snapshot));
  if (filter.from) params.set("from", boundary(filter.from));
  if (filter.until) params.set("until", boundary(filter.until, true));
  if (filter.search.trim()) params.set("search", filter.search.trim());
  if (filter.result) params.set("result", filter.result);
  if (filter.action) params.set("action", filter.action);
  if (filter.hideReads) params.set("hideReads", "true");
  const q = useQuery({
    queryKey: ["audit", user, params.toString(), revision],
    queryFn: () => api<Results>("/audit?" + params),
    refetchOnWindowFocus: false,
    placeholderData: (previous) => previous,
  });
  const data = q.isPlaceholderData ? undefined : q.data;
  const visible =
    data?.rows.filter((a) => reveal || !hidden.includes(a.id)) ?? [];
  function reset(next: typeof empty) {
    freeze(undefined);
    setPage(1);
    apply(next);
    refresh((r) => r + 1);
  }
  function move(next: number) {
    freeze(data?.snapshot);
    setPage(next);
  }
  function toggle(id: number) {
    const next = hidden.includes(id)
      ? hidden.filter((x) => x !== id)
      : [...hidden, id];
    setHidden(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
    } catch {
      warn(
        "Auswahl gilt nur für diese Ansicht. Der Browserspeicher ist nicht verfügbar.",
      );
    }
  }
  return (
    <section className="panel activity-panel">
      <div className="section-heading">
        <div>
          <h2>Zugriffe und Änderungen</h2>
          <p className="subtle">
            Zeitangaben in Ihrer Browser-Zeitzone. Ausblenden ändert nur Ihre
            Ansicht auf diesem Gerät.
          </p>
        </div>
        <button onClick={() => reset(filter)}>Aktualisieren</button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          reset(draft);
        }}
      >
        <div className="audit-filter">
          <Field label="Aktivitäten durchsuchen">
            <input
              type="search"
              maxLength={200}
              placeholder="Benutzer, Aktion, Datensatz oder Details"
              value={draft.search}
              onChange={(e) => setDraft({ ...draft, search: e.target.value })}
            />
          </Field>
          <Field label="Aktion">
            <select
              value={draft.action}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  action: e.target.value,
                  hideReads:
                    e.target.value === "Audit.Gelesen"
                      ? false
                      : draft.hideReads,
                })
              }
            >
              <option value="">Alle Aktionen</option>
              {q.data?.actions.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </Field>
          <Field label="Ergebnis">
            <select
              value={draft.result}
              onChange={(e) => setDraft({ ...draft, result: e.target.value })}
            >
              <option value="">Alle Ergebnisse</option>
              {q.data?.results.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </Field>
          <Field label="Von">
            <input
              type="date"
              value={draft.from}
              max={draft.until || undefined}
              onChange={(e) => setDraft({ ...draft, from: e.target.value })}
            />
          </Field>
          <Field label="Bis">
            <input
              type="date"
              value={draft.until}
              min={draft.from || undefined}
              onChange={(e) => setDraft({ ...draft, until: e.target.value })}
            />
          </Field>
        </div>
        <div className="toolbar-actions">
          <button className="primary">Filtern</button>
          <button
            type="button"
            onClick={() => {
              show(false);
              setDraft(empty);
              reset(empty);
            }}
          >
            Filter zurücksetzen
          </button>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={draft.hideReads}
              onChange={(e) => {
                const next = {
                  ...draft,
                  hideReads: e.target.checked,
                  action: draft.action === "Audit.Gelesen" ? "" : draft.action,
                };
                setDraft(next);
                reset(next);
              }}
            />
            Protokollaufrufe ausblenden
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={reveal}
              onChange={(e) => show(e.target.checked)}
            />
            Ausgeblendete anzeigen
          </label>
        </div>
      </form>
      <ErrorBox error={q.error || warning} />
      {(q.isLoading || q.isPlaceholderData) && (
        <p role="status">Aktivitäten werden geladen …</p>
      )}
      {data && (
        <>
          <div className="activity-pages">
            <span>
              {data.total} Treffer · Seite {page} von{" "}
              {Math.max(1, Math.ceil(data.total / limit))}
              {visible.length < data.rows.length
                ? " · " +
                  (data.rows.length - visible.length) +
                  " hier ausgeblendet"
                : ""}
            </span>
            <button disabled={page <= 1} onClick={() => move(page - 1)}>
              Zurück
            </button>
            <button
              disabled={page * limit >= data.total}
              onClick={() => move(page + 1)}
            >
              Weiter
            </button>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Zeitpunkt</th>
                  <th>Benutzer</th>
                  <th>Aktion</th>
                  <th>Ergebnis</th>
                  <th>Details</th>
                  <th>Ansicht</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((a) => (
                  <tr
                    key={a.id}
                    className={hidden.includes(a.id) ? "event-hidden" : ""}
                  >
                    <td className="nowrap">{date(a.at)}</td>
                    <td>{a.actor}</td>
                    <td>{a.action}</td>
                    <td>
                      <Badge active={a.result === "Erfolgreich"}>
                        {a.result}
                      </Badge>
                    </td>
                    <td>
                      <details>
                        <summary>Anzeigen</summary>
                        <div className="audit-details">
                          <strong>Datensatz</strong>
                          <code>{a.target || "–"}</code>
                          <strong>Korrelations-ID</strong>
                          <code>{a.correlationId || "–"}</code>
                          <pre>{a.details || "Keine weiteren Angaben"}</pre>
                        </div>
                      </details>
                    </td>
                    <td>
                      <button
                        className="table-action"
                        onClick={() => toggle(a.id)}
                      >
                        {hidden.includes(a.id) ? "Einblenden" : "Ausblenden"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!visible.length && (
            <p className="empty">
              {data.rows.length
                ? "Alle Einträge dieser Seite sind ausgeblendet."
                : "Keine passenden Aktivitäten."}
            </p>
          )}
        </>
      )}
    </section>
  );
}
