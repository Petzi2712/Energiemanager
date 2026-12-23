import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, date, type Session } from "./api";
import { Dialog, Field, ErrorBox } from "./ui";
import { media } from "./technical/types";

type Issue = {
  id: string;
  customerId: string;
  number: string;
  name: string;
  medium: string;
  site: string;
  last: string | null;
  due: string;
  affected: number | null;
  lastIssue: string | null;
};

export function ReadingIssues({
  tenant,
  session,
  openPoint,
  overdue,
  suspicious,
}: {
  tenant: string;
  session: Session;
  openPoint: (customer: string, id: string) => void;
  overdue?: number;
  suspicious?: number;
}) {
  const [list, setList] = useState<"overdue" | "suspicious" | null>(null);
  const [search, find] = useState("");
  const q = useQuery({
    enabled: !!list,
    queryKey: ["dashboard-issues", tenant, list],
    staleTime: 0,
    queryFn: () =>
      api<Issue[]>(
        "/dashboard?list=" + list + (tenant ? "&customerId=" + tenant : ""),
      ),
  });
  const names = new Map(session.customers.map((c) => [c.id, c.name]));
  const filtered = q.data?.filter((p) =>
    [p.name, p.number, p.site, names.get(p.customerId), media[p.medium]]
      .join(" ")
      .toLocaleLowerCase("de")
      .includes(search.trim().toLocaleLowerCase("de")),
  );
  const count = filtered?.reduce((sum, p) => sum + (p.affected ?? 0), 0);
  const late = list === "overdue";
  return (
    <>
      {(["overdue", "suspicious"] as const).map((key) => (
        <button
          type="button"
          className="panel issue-stat"
          key={key}
          onClick={() => {
            find("");
            setList(key);
          }}
        >
          <span className="stat-label">
            {key === "overdue"
              ? "ÜBERFÄLLIGE ABLESUNGEN"
              : "AUFFÄLLIGE MESSWERTE"}
          </span>
          <strong>{(key === "overdue" ? overdue : suspicious) ?? "–"}</strong>
          <small>
            Betroffene Zähler anzeigen <span aria-hidden="true">→</span>
          </small>
        </button>
      ))}
      {list && (
        <Dialog
          title={late ? "Überfällige Ablesungen" : "Auffällige Messwerte"}
          onClose={() => setList(null)}
        >
          <Field label="Zähler suchen">
            <input
              type="search"
              value={search}
              onChange={(e) => find(e.target.value)}
              placeholder="Kunde, Standort, Zähler oder Messstellen-ID"
            />
          </Field>
          <ErrorBox error={q.error} />
          {q.isLoading && <p role="status">Zähler werden geladen …</p>}
          {filtered && (
            <>
              <p className="subtle">
                {filtered.length}{" "}
                {filtered.length === 1 ? "Messstelle" : "Messstellen"}
                {!late &&
                  " · " +
                    count +
                    (count === 1
                      ? " auffälliger Messwert"
                      : " auffällige Messwerte")}
              </p>
              {filtered.length > 0 ? (
                <div className="table-scroll issue-list">
                  <table>
                    <thead>
                      <tr>
                        <th>Messstelle</th>
                        <th>Kunde und Standort</th>
                        <th>{late ? "Fällig seit" : "Zuletzt auffällig"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((p) => (
                        <tr key={p.id}>
                          <td>
                            <button
                              className="table-action"
                              onClick={() => openPoint(p.customerId, p.id)}
                            >
                              {p.name} →
                            </button>
                            <small>
                              {p.number} · {media[p.medium]}
                            </small>
                          </td>
                          <td>
                            {names.get(p.customerId)}
                            <small>{p.site}</small>
                          </td>
                          <td>
                            {date(late ? p.due : p.lastIssue)}
                            <small>
                              {late
                                ? p.last
                                  ? "Letzte Ablesung " + date(p.last)
                                  : "Erste Ablesung ausstehend"
                                : p.affected +
                                  " " +
                                  (p.affected === 1 ? "Messwert" : "Messwerte")}
                            </small>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p>
                  {search
                    ? "Keine passenden Messstellen."
                    : "Keine betroffenen Messstellen."}
                </p>
              )}
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
