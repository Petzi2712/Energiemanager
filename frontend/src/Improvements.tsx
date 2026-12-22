import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, type Member } from "./api";
import type { Tree } from "./technical/types";
import { Dialog, Field, ErrorBox, Badge } from "./ui";
import { intervals, header } from "./intervals";
type Fields = Record<string, string>;
type Row = {
  id: string;
  revision: number;
  editor: string;
  saved: string;
  payload: string;
};
type Index = {
  sites: { id: string; name: string; number: string }[];
  items: {
    id: string;
    revision: number;
    title: string;
    site: string;
    state: string;
    due?: string;
  }[];
};
const steps = ["Messen", "Auswerten", "Verbessern", "Prüfen", "Nachweisen"];
const help = [
  "Welchen Verbrauch möchten Sie verbessern?",
  "Wie groß ist der Anteil am Standort? Vergleichen Sie vollständige Jahre mit gleicher Bilanzgrenze.",
  "Was soll sich ändern und wer übernimmt die Umsetzung?",
  "Vergleichen Sie den tatsächlichen Verbrauch mit dem erwarteten Verbrauch ohne Maßnahme im selben Prüfzeitraum.",
  "Was wurde erreicht und wie geht es weiter?",
];
const groups: Fields[] = [
  {
    title: "Titel der Maßnahme",
    site: "Standort",
    point: "Anlage oder Messpunkt",
    source: "Datenquelle und Bezugsjahr",
    annual: "Jahresverbrauch (kWh)",
    prior: "Vorjahr (kWh)",
  },
  {
    total: "Standort gesamt (kWh/Jahr)",
    output: "Produktion (kg/Jahr)",
    use: "Ist der Verbrauch wesentlich?",
    reason: "Begründung der Einstufung",
    basis: "Wie wird der Ausgangsverbrauch bestimmt?",
  },
  {
    solution: "Technische Lösung und Schichtplan",
    day: "Tagsoll (bar)",
    night: "Nacht- und Wochenendsoll (bar)",
    target: "Einsparziel (kWh/Jahr)",
    price: "Arbeitspreis (€/kWh)",
    budget: "Investition (€)",
    priority: "Priorität",
    owner: "Verantwortlich",
    due: "Zieltermin",
    approval: "Freigabe durch / Datum",
    company: "Ausführende Firma",
    done: "Umgesetzt am",
    cost: "Tatsächliche Kosten (€)",
    evidence: "Nachweis oder Dokumentnummer",
    deviation: "Abweichungen",
  },
  {
    start: "Referenz von",
    end: "Referenz bis",
    from: "Prüfung von",
    to: "Prüfung bis",
    reference: "Erwartet ohne Maßnahme (kWh)",
    actual: "Gemessen (kWh)",
    review: "Was beeinflusst das Ergebnis?",
    result: "Prüfergebnis",
  },
  {
    decision: "Entscheidung und Folgeaufgabe",
    followOwner: "Zuständig für Folgeaufgabe",
    followDue: "Wiedervorlage",
  },
];
const choices: Record<string, string[]> = {
  use: ["Ja", "Nein", "Noch offen"],
  priority: ["Hoch", "Mittel", "Niedrig"],
  result: ["Offen", "Nicht bestätigt", "Belegt"],
};
const format = (v: number) =>
  v.toLocaleString("de-DE", { maximumFractionDigits: 4 });
function download(name: string, value: string) {
  const url = URL.createObjectURL(
    new Blob([value], { type: "text/plain;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function Improvements({ customer }: { customer?: Member }) {
  const path = "/improvements/" + customer?.id;
  const q = useQuery({
    queryKey: [path],
    queryFn: () => api<Index>(path),
    enabled: !!customer,
  });
  const [row, setRow] = useState<Row>(),
    [error, setError] = useState<unknown>();
  async function open(id: string, revision: number) {
    try {
      setError(null);
      setRow(await api<Row>(path + "/" + id + "/" + revision));
    } catch (e) {
      setError(e);
    }
  }
  if (!customer) return <p>Bitte zuerst einen Kunden anlegen.</p>;
  const index = q.data;
  return (
    <section className="panel">
      <div className="section-heading">
        <div>
          <h2>{customer.name}</h2>
          <p className="subtle">
            Vom Messpunkt zum Wirksamkeitsnachweis in fünf Schritten
          </p>
        </div>
        <button
          className="primary"
          disabled={!index?.sites.length}
          onClick={() =>
            setRow({
              id: crypto.randomUUID(),
              revision: 0,
              editor: "",
              saved: "",
              payload: JSON.stringify({
                site: index!.sites[0].id,
                state: "Entwurf",
              }),
            })
          }
        >
          + Maßnahme anlegen
        </button>
      </div>
      <ErrorBox error={error || q.error} />
      {q.isLoading && "Maßnahmen werden geladen …"}
      {index && !index.sites.length && (
        <p>Bitte zuerst einen aktiven Standort im Kundenkataster anlegen.</p>
      )}
      {index && !!index.sites.length && !index.items.length && (
        <p className="notice">
          Beginnen Sie mit einem Verbraucher, etwa der Druckluftanlage. Sie
          können jeden Schritt als Entwurf speichern.
        </p>
      )}
      {index?.items.map((r) => (
        <button
          key={r.id}
          className="measure-row"
          onClick={() => open(r.id, r.revision)}
        >
          <strong>{r.title}</strong>
          <span>
            {index.sites.find((s) => s.id === r.site)?.name} · Version{" "}
            {r.revision}
          </span>
          <Badge active={r.state === "Bewertet"}>{r.state}</Badge>
          {r.due && r.state !== "Bewertet" && (
            <span>Zieltermin {r.due.split("-").reverse().join(".")}</span>
          )}
          <span>Öffnen ›</span>
        </button>
      ))}
      {row && index && (
        <Editor
          customer={customer}
          index={index}
          initial={row}
          path={path}
          refresh={() => void q.refetch()}
          close={() => setRow(undefined)}
        />
      )}
    </section>
  );
}
function Editor({
  customer,
  index,
  initial,
  path,
  close,
  refresh,
}: {
  customer: Member;
  index: Index;
  initial: Row;
  path: string;
  close: () => void;
  refresh: () => void;
}) {
  const tree = useQuery({
    queryKey: ["technical", customer.id],
    queryFn: () => api<Tree>("/technical/" + customer.id + "/tree"),
  });
  const [row, setRow] = useState(initial),
    [f, set] = useState<Fields>(() => JSON.parse(initial.payload)),
    [step, go] = useState(0),
    [busy, wait] = useState(false),
    [error, fail] = useState<unknown>(),
    [notice, say] = useState("");
  const dirty = JSON.stringify(f) !== JSON.stringify(JSON.parse(row.payload));
  const latest = Math.max(
    row.revision,
    index.items.find((x) => x.id === row.id)?.revision ?? 0,
  );
  const old = latest > row.revision;
  const data = useMemo(() => (f.csv ? intervals(f.csv) : null), [f.csv]);
  const [advanced, showMore] = useState(false);
  const [implementation, showImplementation] = useState(false);
  const site = index.sites.find((x) => x.id === f.site);
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (dirty) e.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    document.querySelector("dialog:has(.improvement)")?.scrollTo(0, 0);
  }, [step]);
  function discard() {
    return !dirty || confirm("Ungespeicherte Eingaben verwerfen?");
  }
  function change(k: string, v: string) {
    set((prev) => ({ ...prev, [k]: v }));
    say("");
    fail(null);
  }
  async function request(version?: number) {
    if (version && !discard()) return;
    wait(true);
    fail(null);
    say("");
    try {
      const next = version
        ? await api<Row>(path + "/" + row.id + "/" + version)
        : await api<Row>(path + "/" + row.id, "POST", {
            revision: row.revision,
            fields: f,
          });
      setRow(next);
      set(JSON.parse(next.payload));
      refresh();
      if (!version) say("Version " + next.revision + " gespeichert.");
    } catch (e) {
      fail(e);
    } finally {
      wait(false);
    }
  }
  const n = (k: string) => (f[k] ? Number(f[k]) : NaN);
  const saving = n("target") * n("price"),
    delta = n("reference") - n("actual");
  const metrics = [
    [["Änderung zum Vorjahr", (n("annual") / n("prior") - 1) * 100, "%"]],
    [
      ["Anteil", (n("annual") / n("total")) * 100, "%"],
      ["Kennzahl", n("annual") / n("output"), "kWh/kg"],
    ],
    [
      ["Prognose", saving, "€/Jahr"],
      ["Amortisation", n("budget") / saving, "Jahre"],
    ],
    [
      ["Differenz", delta, "kWh"],
      ["Relative Einsparung", (delta / n("reference")) * 100, "%"],
      ["Kostenwirkung", delta * n("price"), "€"],
    ],
    [],
  ] as [string, number, string][][];
  const stats = metrics.map((group) =>
    group
      .filter(([, v]) => Number.isFinite(v))
      .map(([label, v, u]) => label + " " + format(v) + " " + u)
      .join(" · "),
  );
  const gaps = [
    "title site point source", "basis", "solution target owner due approval done evidence",
    "start end from to reference actual review result", "decision"
  ].map((keys,i)=>keys.split(" ").filter(k=>!f[k]?.trim()).map(k=>groups[i][k]));
  const sheet = [
    "sysDATIQ · Maßnahmenblatt",
    customer.name + " · " + f.state,
    "Version " +
      row.revision +
      " · " +
      row.editor +
      " · " +
      new Date(row.saved).toLocaleString("de-DE"),
    ...groups.flatMap((group, i) => [
      "",
      steps[i],
      ...Object.entries(group)
        .filter(([k]) => f[k])
        .map(
          ([k, label]) =>
            label +
            " – " +
            (k === "site" ? (f.siteLabel ?? site?.name ?? f.site) : f[k]),
        ),
      stats[i],
    ]),
    data
      ? data.count +
        " Intervalle · " +
        format(data.energy) +
        " kWh · " +
        data.gap +
        " fehlend"
      : "",
  ].join("\n");
  return (
    <Dialog
      title={f.title || "Neue Maßnahme"}
      onClose={() => {
        if (!busy && discard()) close();
      }}
    >
      <div className="improvement">
        <div className="measure-tools">
          <strong>{customer.name}</strong>
          {row.revision > 0 && (
            <select
              aria-label="Gespeicherte Version"
              disabled={busy}
              value={row.revision}
              onChange={(e) => request(+e.target.value)}
            >
              {Array.from({ length: latest }, (_, i) => (
                <option key={i} value={latest - i}>
                  Version {latest - i}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="measure-tools">
          {steps.map((s, i) => (
            <button
              key={s}
              aria-current={step === i ? "step" : undefined}
              onClick={() => go(i)}
            >
              {i + 1} {s}
            </button>
          ))}
        </div>
        <p>{help[step]}</p>
        {old && <p className="notice">Frühere Version · schreibgeschützt</p>}
        <fieldset disabled={busy || old}>
          {step === 2 && (
            <div className="measure-tools">
              <button
                aria-expanded={advanced}
                onClick={() => showMore(!advanced)}
              >
                Druckluft und Kosten {advanced ? "−" : "+"}
              </button>
              <button
                aria-expanded={implementation}
                onClick={() => showImplementation(!implementation)}
              >
                Freigabe und Umsetzung {implementation ? "−" : "+"}
              </button>
            </div>
          )}
          <div className="form-grid">
            {Object.entries(groups[step])
              .filter(
                ([k]) =>
                  (advanced ||
                    !["day", "night", "price", "budget"].includes(k)) &&
                  (implementation ||
                    ![
                      "approval",
                      "company",
                      "done",
                      "cost",
                      "evidence",
                      "deviation",
                    ].includes(k)),
              )
              .map(([k, label]) => {
                const type = "due done start end from to followDue"
                  .split(" ")
                  .includes(k)
                  ? "date"
                  : "annual prior total output target price budget cost reference actual day night"
                        .split(" ")
                        .includes(k)
                    ? "number"
                    : "text";
                const props = {
                  value: f[k] ?? "",
                  list: k === "point" ? "available-points" : undefined,
                  placeholder: (
                    {
                      title: "z. B. Nachtabschaltung",
                      point: "Auswählen oder eingeben",
                      source: "z. B. Stromrechnung 2025",
                      basis: "Wie wurde der Vergleichswert ermittelt?",
                      review: "Waren Produktion und Laufzeit vergleichbar?",
                      decision: "Was wird als Nächstes getan?",
                      solution: "Was soll sich konkret ändern?",
                    } as Fields
                  )[k],
                  onChange: (
                    e: React.ChangeEvent<
                      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
                    >,
                  ) => {
                    if (k === "site" && f.site !== e.target.value && f.point)
                      change("point", "");
                    change(k, e.target.value);
                  },
                };
                return (
                  <Field key={k} label={label}>
                    {k === "site" ? (
                      <select {...props}>
                        {!site && (
                          <option value={f.site}>
                            {f.siteLabel || "Standort wählen"}
                          </option>
                        )}
                        {index.sites.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.number} · {s.name}
                          </option>
                        ))}
                      </select>
                    ) : choices[k] ? (
                      <select {...props}>
                        <option value="">Bitte wählen</option>
                        {choices[k].map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    ) : [
                        "solution",
                        "review",
                        "basis",
                        "decision",
                        "reason",
                        "deviation",
                      ].includes(k) ? (
                      <textarea
                        rows={3}
                        maxLength={k === "title" ? 160 : 2000}
                        {...props}
                      />
                    ) : (
                      <input
                        type={type}
                        min={type === "number" ? 0 : undefined}
                        step="any"
                        maxLength={k === "title" ? 160 : 2000}
                        {...props}
                      />
                    )}
                  </Field>
                );
              })}
          </div>
          {step === 0 && (
            <datalist id="available-points">
              {tree.data?.points
                .filter(
                  (x) => x.assignment.siteId === f.site && x.point.isActive,
                )
                .map((x) => (
                  <option
                    key={x.point.id}
                    value={x.point.name + " · " + x.point.number}
                  />
                ))}
            </datalist>
          )}
          {step === 0 && (
            <>
              <details open={!!data}>
                <summary>Viertelstunden importieren (optional)</summary>
                <p className="subtle">
                  Je Zeile Intervallbeginn mit UTC-Offset, kWh und bar. Eine
                  neue Datei ersetzt die Messreihe dieser Fassung.
                </p>
                <button
                  onClick={() =>
                    download(
                      "Vorlage.csv",
                      header + "\n2026-01-01T00:00+01:00;12,5;7\n",
                    )
                  }
                >
                  CSV-Beispiel
                </button>
                <input
                  aria-label="Messreihe"
                  type="file"
                  accept=".csv"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    try {
                      wait(true);
                      if (file.size > 2000000)
                        throw Error("Maximal 2 MB pro Datei.");
                      const parsed = intervals(await file.text());
                      change("csv", parsed.csv);
                      say(
                        parsed.count +
                          " Messpunkte übernommen · " +
                          parsed.duplicates +
                          " Duplikate übersprungen.",
                      );
                    } catch (e) {
                      fail(e);
                    } finally {
                      wait(false);
                    }
                  }}
                />
                {data && (
                  <>
                    <p className="notice">
                      {data.count} {data.count === 1 ? "Wert" : "Werte"} ·{" "}
                      {format(data.energy)} kWh · {data.low}–{data.high} bar ·{" "}
                      {data.gap} fehlende Intervalle innerhalb der Reihe
                    </p>
                    <button onClick={() => change("csv", "")}>
                      Messreihe entfernen
                    </button>
                  </>
                )}
              </details>
            </>
          )}
          {step === 2 && (
            <p className="subtle">
              Die Sollwerte dokumentieren die Planung. Die Anlage wird vor Ort
              eingestellt.
            </p>
          )}
          {step === 3 && data && (
            <button
              disabled={data.gap > 0}
              onClick={() => change("actual", String(+data.energy.toFixed(8)))}
            >
              Gesamte Messreihe übernehmen ({format(data.energy)} kWh)
            </button>
          )}
          {step === 4 && (
            <>
              <p className="notice">
                {stats[2] || "Prognose offen"}
                <br />
                {stats[3] || "Vergleich offen"} · Wirkung{" "}
                {f.state === "Bewertet" ? f.result || "offen" : "offen"}
              </p>
            </>
          )}
        </fieldset>
        {stats[step] && <p className="notice">{stats[step]}</p>}
        {step === 4 && (
          <div>
            <strong>Vollständigkeit für die Bewertung</strong>
            {gaps.every(list=>!list.length) ? <p>Alle Pflichtangaben vorhanden. Zeiträume und Wirkung beim Speichern prüfen.</p> :
              gaps.map((list,i)=>list.length>0 && <p key={i}>
                <button onClick={()=>{ if(i===2) showImplementation(true); go(i); }}>{steps[i]}</button>{" "}Fehlt noch · {list.join(", ")}
              </p>)}
            {f.state==="Bewertet" && (!f.followOwner?.trim() || !f.followDue) && <p>Empfehlung · Zuständigkeit und Wiedervorlage für die nächste Runde ergänzen.</p>}
            Für den Abschluss Status „Bewertet“ wählen und speichern. Das
            Maßnahmenblatt enthält die ausgewählte gespeicherte Fassung.
          </div>
        )}
        {step === 4 && row.revision > 0 && (
          <div className="measure-tools">
          {!dirty && <a href={"/api"+path+"/"+row.id+"/"+row.revision+"/pdf"} download>Maßnahmenblatt als PDF · Version {row.revision}</a>}
          <button
            disabled={dirty}
            onClick={() =>
              download("Massnahme-v" + row.revision + ".txt", sheet)
            }
          >
            Maßnahmenblatt herunterladen (Text)
          </button>
          </div>
        )}
        <ErrorBox error={error} />
        <p role="status" className="subtle">
          {notice ||
            (dirty
              ? "Ungespeicherte Änderungen"
              : row.editor &&
                row.editor +
                  " · " +
                  new Date(row.saved).toLocaleString("de-DE"))}
        </p>
        <div className="measure-tools">
          <select
            aria-label="Status"
            value={f.state}
            disabled={busy || old}
            onChange={(e) => change("state", e.target.value)}
          >
            {["Entwurf", "Geplant", "Umgesetzt", "Bewertet"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button
            disabled={busy || old || !dirty}
            onClick={() => request()}
            className={step === 4 ? "primary" : ""}
          >
            Speichern
          </button>
          {step > 0 && <button onClick={() => go(step - 1)}>Zurück</button>}
          {step < 4 && (
            <button className="primary" onClick={() => go(step + 1)}>
              Weiter ›
            </button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
