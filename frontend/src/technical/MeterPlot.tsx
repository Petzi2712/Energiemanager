import { charts, type Chart } from "../Monthly";
import { num } from "./types";
import type { Series, Scale } from "./Consumption";

const colors = [
  "#e77417",
  "#37414a",
  "#a63d12",
  "#f3ab53",
  "#818992",
  "#673b24",
];
export const channels = [
  "Hauptzähler",
  "Direkte Unterzähler",
  "Nicht zugeordnet",
];
export const titles: Record<Chart, string> = {
  vertical: "Mengen je Zeitraum",
  horizontal: "Balkenvergleich",
  line: "Zeitverlauf",
  heat: "Heatmap",
  pie: "Zeitanteile",
  donut: "Anteile nach Zeitraum",
};
const fmt = (n: number) =>
  n !== 0 && (Math.abs(n) < 0.001 || Math.abs(n) >= 1000000)
    ? n.toExponential(1).replace(".", ",")
    : new Intl.NumberFormat("de-DE", { maximumSignificantDigits: 4 }).format(n);
function ticks(n: number, count: number) {
  const stops = Math.min(count, n);
  return Array.from({ length: stops }, (_, i) =>
    Math.round((i * (n - 1)) / Math.max(1, stops - 1)),
  );
}

export function MeterPlot({
  data,
  scale,
  chart,
}: {
  data: Series;
  scale: Scale;
  chart: Chart;
}) {
  const { buckets, unit, bucket, timeZone } = data;
  const n = buckets.length;
  const date = new Intl.DateTimeFormat("de-DE", {
    timeZone,
    ...(bucket === "Year"
      ? { year: "numeric" }
      : bucket === "Month"
        ? { month: "2-digit", year: "2-digit" }
        : bucket === "Hour"
          ? {
              day: "2-digit",
              month: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
            }
          : { day: "2-digit", month: "2-digit", year: "2-digit" }),
  });
  const label = (index: number) =>
    date.format(new Date(buckets[index].from)).replace(", ", " ");
  const values = buckets.map((b) => [
    b.consumption ?? b.availableConsumption,
    b.submeterTotal,
    b.unassignedConsumption,
  ]);
  const round = chart === "pie" || chart === "donut";
  const visible =
    round || chart === "heat" || !data.children.length ? [0] : scale.channels;
  const points = values
    .flatMap((row) => visible.map((i) => row[i]))
    .filter((v): v is number => v !== null);
  const min = Math.min(0, ...points);
  const peak = Math.max(0, ...points);
  const max = Math.max(peak, Number(scale.maximum)) || 1;
  const factor = (value: number) => (value - min) / (max - min);
  const tip = (i: number, k = 0) =>
    label(i) +
    " · " +
    channels[k] +
    " · " +
    num(values[i][k]) +
    " " +
    unit +
    " · " +
    buckets[i].status;
  function shares() {
    const total = points.reduce((a, b) => a + b, 0);
    if (total <= 0)
      return (
        <text x="360" y="170" textAnchor="middle">
          Keine positiven Mengen für Anteile
        </text>
      );
    // Group adjacent intervals, always retaining their chronological order.
    const size = Math.ceil(n / 6);
    let offset = 0;
    return (
      <>
        {Array.from({ length: Math.ceil(n / size) }, (_, j) => {
          const first = j * size,
            last = Math.min(n, first + size) - 1;
          const amount = values
            .slice(first, last + 1)
            .reduce((a, v) => a + (v[0] ?? 0), 0);
          const percent = (amount / total) * 100;
          const start = offset;
          offset += percent;
          const endLabel = date
            .format(new Date(new Date(buckets[last].to).getTime() - 1))
            .replace(", ", " ");
          const text =
            label(first) + (label(first) === endLabel ? "" : " – " + endLabel);
          const y = 160 + (j - (Math.ceil(n / size) - 1) / 2) * 47;
          const edge = (fraction: number) => {
            const angle = (fraction * Math.PI) / 50;
            return (
              163 + 131 * Math.sin(angle) + " " + (164 - 131 * Math.cos(angle))
            );
          };
          const arc =
            percent >= 100
              ? "M163 33 A131 131 0 1 1 163 295 A131 131 0 1 1 163 33Z"
              : "M163 164 L" +
                edge(start) +
                " A131 131 0 " +
                (percent > 50 ? 1 : 0) +
                " 1 " +
                edge(offset) +
                " Z";
          return (
            <g key={j}>
              {percent > 0 && (
                <path d={arc} fill={colors[j]}>
                  <title>{text + " · " + num(amount) + " " + unit}</title>
                </path>
              )}
              <rect
                x="332"
                y={y - 10}
                width="14"
                height="14"
                rx="3"
                fill={colors[j]}
              />
              <text x="358" y={y + 4} fontSize={bucket === "Hour" ? 16 : 19}>
                {text}
              </text>
              <text x="705" y={y + 4} textAnchor="end" fontWeight="bold">
                {percent.toFixed(1).replace(".", ",")} %
              </text>
            </g>
          );
        })}
        {chart === "donut" && <circle cx="163" cy="164" r="67" fill="#fff" />}
        {chart === "donut" && (
          <text
            x="163"
            y="160"
            fontSize="21"
            fontWeight="bold"
            textAnchor="middle"
          >
            {fmt(total)}
            <tspan x="163" dy="24" fontSize="16">
              {unit}
            </tspan>
          </text>
        )}
      </>
    );
  }
  function heat() {
    // Read down each column, then continue with the following time block.
    const rows = Math.min(
      n,
      bucket === "Hour"
        ? 24
        : bucket === "Day"
          ? 7
          : bucket === "Month"
            ? 12
            : Math.ceil(Math.sqrt(n / 2)),
    );
    const cols = Math.ceil(n / rows),
      w = 625 / cols,
      h = 216 / rows;
    const dayLabel = new Intl.DateTimeFormat("de-DE", {
      timeZone,
      weekday: "short",
    });
    const monthLabel = new Intl.DateTimeFormat("de-DE", {
      timeZone,
      month: "short",
    });
    const rowLabel = (i: number) => {
      const start = new Date(buckets[i].from);
      if (bucket === "Day") return dayLabel.format(start);
      if (bucket === "Month") return monthLabel.format(start);
      if (bucket === "Hour") return "+" + i + " h";
      return String(i + 1);
    };
    return (
      <>
        {ticks(rows, 7).map((i) => (
          <text key={i} x="58" y={16 + (i + 0.5) * h} textAnchor="end">
            {rowLabel(i)}
          </text>
        ))}
        {values.map((row, i) => (
          <rect
            key={i}
            x={67 + Math.floor(i / rows) * w}
            y={10 + (i % rows) * h}
            width={w}
            height={h}
            stroke="#fff"
            strokeWidth={Math.min(1, w / 5)}
            fill={
              row[0] === null
                ? "#e1e4e6"
                : "hsl(" +
                  (39 - 28 * factor(row[0])) +
                  ", 91%, " +
                  (92 - 55 * factor(row[0])) +
                  "%)"
            }
          >
            <title>{tip(i)}</title>
          </rect>
        ))}
        {ticks(cols, bucket === "Hour" ? 4 : 6).map((i) => (
          <text
            key={i}
            x={67 + (i + 0.5) * w}
            y="251"
            textAnchor={
              cols > 5 && i === 0
                ? "start"
                : cols > 5 && i === cols - 1
                  ? "end"
                  : "middle"
            }
          >
            {label(i * rows)}
          </text>
        ))}
        <text x="30" y="301">
          0 {unit}
        </text>
        {Array.from({ length: 30 }, (_, i) => (
          <rect
            key={i}
            x={118 + 10 * i}
            y="287"
            width="10.5"
            height="14"
            fill={
              "hsl(" +
              (39 - (28 * i) / 29) +
              ", 91%, " +
              (92 - (55 * i) / 29) +
              "%)"
            }
          />
        ))}
        <text x="429" y="301">
          {fmt(max)} {unit}
        </text>
        <rect x="585" y="287" width="15" height="14" fill="#e1e4e6" />
        <text x="607" y="301">
          Lücke
        </text>
      </>
    );
  }
  function series() {
    const horizontal = chart === "horizontal";
    const x = (i: number) => 98 + ((i + 0.5) * 598) / n,
      y = (v: number) => 238 - factor(v) * 216;
    const bar = ((horizontal ? 216 : 598) * 0.8) / n / visible.length;
    return (
      <>
        {[0, 1, 2, 3, 4].map((t) => {
          const v = min + ((max - min) * t) / 4;
          return (
            <g key={t}>
              {horizontal ? (
                <line
                  x1={147 + 132 * t}
                  x2={147 + 132 * t}
                  y1="12"
                  y2="238"
                  stroke="#dee2e5"
                />
              ) : (
                <line x1="98" x2="696" y1={y(v)} y2={y(v)} stroke="#dee2e5" />
              )}
              <text
                x={horizontal ? 147 + 132 * t : 87}
                y={horizontal ? 266 : y(v) + 6}
                textAnchor={horizontal ? "middle" : "end"}
              >
                {fmt(v)}
              </text>
            </g>
          );
        })}
        {ticks(n, bucket === "Hour" ? 4 : 6).map((i) => (
          <text
            key={i}
            x={horizontal ? 136 : x(i)}
            y={horizontal ? 28 + ((i + 0.5) * 216) / n : 267}
            textAnchor={
              horizontal
                ? "end"
                : i === 0 && n > 6
                  ? "start"
                  : i === n - 1 && n > 6
                    ? "end"
                    : "middle"
            }
          >
            {label(i)}
          </text>
        ))}
        {visible.map((k, j) => {
          let connected = false,
            path = "";
          return (
            <g key={k} fill={colors[k]}>
              {values.map((row, i) => {
                const v = row[k];
                if (v === null) {
                  connected = false;
                  return null;
                }
                const offset = (j - visible.length / 2) * bar;
                const title = <title>{tip(i, k)}</title>;
                if (chart === "line") {
                  path += (connected ? "L" : "M") + x(i) + " " + y(v);
                  connected = true;
                  return (
                    <circle
                      key={i}
                      cx={x(i)}
                      cy={y(v)}
                      r={n > 120 ? 1.5 : 4}
                      opacity={buckets[i].coverage < 1 ? 0.6 : 1}
                    >
                      {title}
                    </circle>
                  );
                }
                return (
                  <rect
                    key={i}
                    x={
                      horizontal
                        ? 147 + 528 * factor(Math.min(0, v))
                        : x(i) + offset
                    }
                    y={
                      horizontal
                        ? 22 + ((i + 0.5) * 216) / n + offset
                        : y(Math.max(0, v))
                    }
                    width={horizontal ? (528 * Math.abs(v)) / (max - min) : bar}
                    height={
                      horizontal ? bar : (216 * Math.abs(v)) / (max - min)
                    }
                    opacity={buckets[i].coverage < 1 ? 0.6 : 1}
                  >
                    {title}
                  </rect>
                );
              })}
              {chart === "line" && (
                <path
                  d={path}
                  fill="none"
                  stroke={colors[k]}
                  strokeWidth="3"
                  pointerEvents="none"
                />
              )}
              <rect x={98 + j * 206} y="295" width="14" height="14" rx="2" />
              <text x={120 + j * 206} y="308" fill="#35414b">
                {channels[k]}
              </text>
            </g>
          );
        })}
      </>
    );
  }
  return (
    <svg
      className="meter-plot"
      role="img"
      aria-label={
        (chart === "vertical"
          ? "Balkendiagramm des Verbrauchs"
          : charts[chart]) +
        " in " +
        unit
      }
      xmlns="http://www.w3.org/2000/svg"
      width="720"
      height="328"
      viewBox="0 0 720 328"
      fontFamily="Arial,sans-serif"
      fill="#35414b"
      fontSize="18"
    >
      <rect width="720" height="328" fill="white" />
      {!points.length ? (
        <text x="360" y="165" textAnchor="middle">
          Keine berechenbaren Werte im Zeitraum
        </text>
      ) : round ? (
        shares()
      ) : chart === "heat" ? (
        heat()
      ) : (
        series()
      )}
    </svg>
  );
}
