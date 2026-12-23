import { charts, type Chart } from "../Monthly";
import { MeterPlot, channels, titles } from "./MeterPlot";
import { exportMeterChart, type Format } from "./meterExport";
import "./meter-dashboard.css";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { ErrorBox, Field } from "../ui";
import { localInput, meterNum as num, type PointView } from "./types";

type Bucket = {
  from: string;
  to: string;
  consumption: number | null;
  availableConsumption: number | null;
  submeterTotal: number | null;
  unassignedConsumption: number | null;
  coverage: number;
  status: string;
};
export type Series = {
  number: string;
  name: string;
  dataId: string;
  register: string;
  bucket: keyof typeof options;
  from: string;
  to: string;
  unit: string;
  status: string;
  consumption: number | null;
  availableConsumption: number | null;
  coverage: number;
  submeterTotal: number | null;
  unassignedConsumption: number | null;
  timeZone: string;
  warning: string;
  method: string;
  buckets: Bucket[];
  children: {
    pointId: string;
    name: string;
    consumption: number | null;
    unit: string;
  }[];
};
const options = {
  Hour: "Stunden",
  Day: "Tage",
  Week: "Wochen",
  Month: "Monate",
  Year: "Jahre",
  Total: "Gesamtzeitraum",
};
export type Scale = {
  from: string;
  to: string;
  bucket: keyof typeof options;
  register: "main" | "feed";
  chart: Chart;
  maximum: string;
  channels: number[];
};
export type MeterFocus = { view: PointView; settings: Scale };

function period(to: Date, days: number) {
  const from = new Date(to);
  if (days === 1) from.setTime(to.getTime() - 86400000);
  else from.setDate(from.getDate() - days);
  return { from: localInput(from), to: localInput(to) };
}
const tiles: Chart[] = ["vertical", "line", "heat", "donut"];
const formats: Record<Format, string> = {
  jpeg: "JPEG",
  pdf: "PDF",
  xlsx: "Excel",
};
export function Consumption({
  view,
  initial,
  onAnalyse,
  onManage,
  onBack,
  onAll,
}: {
  view: PointView;
  initial?: Scale;
  onManage?: () => void;
  onAnalyse?: (focus: MeterFocus) => void;
  onBack?: (focus: MeterFocus) => void;
  onAll?: () => void;
}) {
  const { point, latestReading } = view;
  const detail = !!onBack;
  const [scale, apply] = useState<Scale>(
    () =>
      initial ?? {
        ...period(latestReading ? new Date(latestReading.at) : new Date(), 30),
        bucket: "Day",
        register: "main",
        chart: "vertical",
        maximum: "",
        channels: [0, 1],
      },
  );
  const [draft, setDraft] = useState(scale);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const plot = useRef<HTMLDivElement>(null);
  const params = new URLSearchParams({
    from: new Date(scale.from).toISOString(),
    to: new Date(scale.to).toISOString(),
    bucket: scale.bucket,
    register: scale.register,
  });
  const q = useQuery({
    queryKey: ["consumption", point.id, point.version, params.toString()],
    queryFn: () => api<Series>("/meters/" + point.id + "/series?" + params),
    retry: false,
  });
  const data = q.data;
  const formatter = new Intl.DateTimeFormat("de-DE", {
    timeZone: data?.timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const register =
    scale.register === "feed"
      ? "Einspeisung 2.8.0"
      : view.installation?.bidirectional
        ? "Bezug 1.8.0"
        : point.direction === "Export"
          ? "Einspeisung"
          : "Hauptzählwerk";
  const range =
    formatter.format(new Date(scale.from)) +
    " – " +
    formatter.format(new Date(scale.to)) +
    " · " +
    options[scale.bucket] +
    " · " +
    register +
    (data ? " · " + data.timeZone : "");
  const coverage = data ? Math.floor(data.coverage * 1000) / 10 : 0;
  const estimated = data?.buckets.some((b) => b.status === "Zeitanteilig");
  const status = data
    ? [
        data.status,
        estimated && data.status !== "Zeitanteilig"
          ? "zeitanteilige Werte"
          : "",
        num(coverage) + " % abgedeckt",
        data.coverage < 1 ? "nur verfügbare Mengen" : "",
        detail && scale.chart === "heat" ? "Spalten von oben nach unten" : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  async function save(format: Format) {
    const svg = plot.current?.querySelector("svg.meter-plot");
    if (!data || !(svg instanceof SVGSVGElement)) return;
    setError(undefined);
    setBusy(true);
    try {
      await exportMeterChart(svg, data, point.id, scale, range, status, format);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  function commit(next: Scale) {
    setError(undefined);
    apply(next);
    setDraft(next);
    setOpen(false);
  }
  const round = detail && ["pie", "donut"].includes(draft.chart);
  return (
    <section
      className={
        "panel consumption-panel " + (detail ? "meter-analysis" : "meter-board")
      }
    >
      {detail && (
        <div className="toolbar-actions meter-return">
          <button onClick={() => onBack({ view, settings: scale })}>
            ← Zum Zähler
          </button>
          <button onClick={onAll}>Alle Auswertungen</button>
        </div>
      )}
      <div className="plot-heading">
        <div className="plot-title">
          <h2>{point.name}</h2>
          <span className="subtle"> · {point.number}</span>
        </div>
        <div className="toolbar-actions">
          {onManage && <button onClick={onManage}>Gerät und Ablesung ↓</button>}
          {view.installation?.bidirectional && (
            <select
              aria-label="Zählwerk"
              value={scale.register}
              onChange={(e) =>
                commit({
                  ...scale,
                  register: e.target.value as Scale["register"],
                })
              }
            >
              <option value="main">Bezug 1.8.0</option>
              <option value="feed">Einspeisung 2.8.0</option>
            </select>
          )}
          {detail &&
            (Object.keys(formats) as Format[]).map((f) => (
              <button
                key={f}
                onClick={() => save(f)}
                disabled={
                  busy ||
                  q.isFetching ||
                  !data ||
                  !!q.error ||
                  data.availableConsumption == null
                }
                title={
                  "Angezeigtes Diagramm als " + formats[f] + " herunterladen"
                }
              >
                {formats[f]}
              </button>
            ))}
        </div>
      </div>
      <details
        className="consumption-config"
        open={open}
        onToggle={(e) => setOpen(e.currentTarget.open)}
      >
        <summary>
          Zeitraum und Skalierung <small>{range}</small>
        </summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (new Date(draft.from) >= new Date(draft.to))
              return setError("Der Beginn muss vor dem Ende liegen.");
            if (draft.maximum !== "" && Number(draft.maximum) <= 0)
              return setError("Das Maximum muss positiv sein.");
            commit({ ...draft, maximum: round ? "" : draft.maximum });
          }}
        >
          <div className="toolbar-actions meter-presets">
            {[1, 7, 30, 365].map((days) => (
              <button
                key={days}
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    ...period(new Date(), days),
                    bucket:
                      days === 1 ? "Hour" : days === 365 ? "Month" : "Day",
                  })
                }
              >
                {days === 1 ? "Letzte 24 Stunden" : "Letzte " + days + " Tage"}
              </button>
            ))}
            {latestReading && (
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    ...period(new Date(latestReading.at), 30),
                    bucket: "Day",
                  })
                }
              >
                30 Tage bis zur letzten Ablesung
              </button>
            )}
          </div>
          <div className="form-grid">
            <Field label="Beginn (Browser-Ortszeit)">
              <input
                required
                type="datetime-local"
                step="1"
                value={draft.from}
                onChange={(e) => setDraft({ ...draft, from: e.target.value })}
              />
            </Field>
            <Field label="Ende (Browser-Ortszeit)">
              <input
                required
                type="datetime-local"
                step="1"
                value={draft.to}
                onChange={(e) => setDraft({ ...draft, to: e.target.value })}
              />
            </Field>
            <Field label="Balken gruppieren nach">
              <select
                value={draft.bucket}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    bucket: e.target.value as Scale["bucket"],
                  })
                }
              >
                {Object.entries(options).map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            {detail && (
              <Field label="Diagrammart">
                <select
                  value={draft.chart}
                  onChange={(e) =>
                    setDraft({ ...draft, chart: e.target.value as Chart })
                  }
                >
                  {Object.entries(charts).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {!round && (
              <Field
                label={"Skalenmaximum (" + point.unit + ")"}
                help="Größere Messwerte erweitern die Skala automatisch."
              >
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="1e20"
                  value={draft.maximum}
                  placeholder="Automatisch"
                  onChange={(e) =>
                    setDraft({ ...draft, maximum: e.target.value })
                  }
                />
              </Field>
            )}
          </div>
          {!!data?.children.length &&
            !round &&
            (!detail || draft.chart !== "heat") && (
              <div className="meter-channels">
                {channels.map((name, i) => (
                  <label className="checkbox" key={name}>
                    <input
                      type="checkbox"
                      checked={draft.channels.includes(i)}
                      disabled={
                        draft.channels.length === 1 && draft.channels[0] === i
                      }
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          channels: e.target.checked
                            ? [...draft.channels, i].sort()
                            : draft.channels.filter((k) => k !== i),
                        })
                      }
                    />
                    {name}
                  </label>
                ))}
              </div>
            )}
          <button className="primary" disabled={q.isFetching}>
            Zeitraum übernehmen
          </button>
        </form>
      </details>
      <ErrorBox error={error || q.error} />
      {!!(q.error || error) && (
        <button
          onClick={() => {
            setError(undefined);
            void q.refetch();
          }}
        >
          Neu laden
        </button>
      )}
      {q.isLoading && <p role="status">Messwerte werden berechnet …</p>}
      {data && (
        <>
          {!detail && (
            <dl className="meter-kpis">
              <div>
                <dt>
                  {data.consumption == null ? "Erfasste Teilmenge" : register}
                </dt>
                <dd>
                  {num(data.consumption ?? data.availableConsumption)}{" "}
                  {data.unit}
                </dd>
              </div>
              <div>
                <dt>Zeitliche Abdeckung</dt>
                <dd>{num(coverage)} %</dd>
              </div>
              {!data.children.length && latestReading && (
                <div>
                  <dt>Letzter Zählerstand</dt>
                  <dd>
                    {num(
                      scale.register === "feed"
                        ? latestReading.exportValue
                        : latestReading.value,
                    )}{" "}
                    {point.unit}
                  </dd>
                </div>
              )}
              {!!data.children.length && (
                <>
                  <div>
                    <dt>Direkte Unterzähler</dt>
                    <dd>
                      {num(data.submeterTotal)} {data.unit}
                    </dd>
                  </div>
                  <div>
                    <dt>Nicht zugeordnet</dt>
                    <dd>
                      {num(data.unassignedConsumption)} {data.unit}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          )}
          <div ref={plot} className="meter-plots">
            {(detail ? [scale.chart] : tiles).map((chart) => (
              <article className="meter-card" key={chart} data-chart={chart}>
                <div className="plot-heading">
                  <div>
                    <h3>
                      {detail ? charts[chart] : titles[chart]} · {data.unit}
                    </h3>
                    <small>
                      {chart === "heat"
                        ? "Hauptzähler · spaltenweise von oben nach unten"
                        : chart === "donut" || chart === "pie"
                          ? "Hauptzähler · Anteil an der erfassten Menge"
                          : options[scale.bucket] + " · " + register}
                    </small>
                  </div>
                  {onAnalyse && (
                    <button
                      title={titles[chart] + " in Auswertungen öffnen"}
                      aria-label={titles[chart] + " in Auswertungen öffnen"}
                      onClick={() =>
                        onAnalyse({ view, settings: { ...scale, chart } })
                      }
                    >
                      <svg
                        width="19"
                        height="19"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <path d="M10 4H4v16h16v-6M13 3h8v8M21 3 10 14" />
                      </svg>
                    </button>
                  )}
                </div>
                <div
                  className={
                    chart === "vertical" ? "chart-responsive" : "tile-plot"
                  }
                >
                  <MeterPlot data={data} scale={scale} chart={chart} />
                </div>
              </article>
            ))}
          </div>
          <p className="meter-status">{status}</p>
          {data.warning && <p className="notice">{data.warning}</p>}
          {data.coverage < 1 && (
            <p className="subtle">
              Für Teile des Zeitraums fehlen Ablesungen. Lücken bleiben leer.
              Teilmengen sind in der Wertetabelle gekennzeichnet.
            </p>
          )}
          <details className="chart-values">
            <summary>Werte und Unterzähler anzeigen</summary>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Zeitraum</th>
                    <th>Menge ({data.unit})</th>
                    <th>Unterzähler ({data.unit})</th>
                    <th>Rest ({data.unit})</th>
                    <th>Datenbasis</th>
                  </tr>
                </thead>
                <tbody>
                  {data.buckets.map((b) => (
                    <tr key={b.from}>
                      <td>
                        {new Date(b.from).toLocaleString("de-DE", {
                          timeZone: data.timeZone,
                        })}{" "}
                        –{" "}
                        {new Date(b.to).toLocaleString("de-DE", {
                          timeZone: data.timeZone,
                        })}
                      </td>
                      <td>{num(b.consumption ?? b.availableConsumption)}</td>
                      <td>{num(b.submeterTotal)}</td>
                      <td>{num(b.unassignedConsumption)}</td>
                      <td>
                        {b.status} · {num(Math.floor(b.coverage * 1000) / 10)} %
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.children.map((c) => (
              <p key={c.pointId}>
                {c.name} · {num(c.consumption)} {c.unit}
              </p>
            ))}
          </details>
          <details className="chart-values">
            <summary>Wie werden die Werte berechnet?</summary>
            <p className="subtle">
              {data.method} Kalendergrenzen in {data.timeZone}. Die Heatmap
              zeigt aufeinanderfolgende Zeitabschnitte. Kreisdiagramme fassen
              diese für die Lesbarkeit in bis zu sechs Gruppen zusammen.
            </p>
          </details>
        </>
      )}
    </section>
  );
}
