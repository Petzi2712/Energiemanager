import { useLayoutEffect, useRef, useState } from "react";
import { charts, type Chart } from "../Monthly";
import { meterNum as num } from "./types";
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
  Math.abs(n) >= 100000 ? n.toExponential(2).replace(".", ",") : num(n);

// SVG coordinates stay in the 720-unit viewBox, including in file exports.
function timeTicks(
  count: number,
  start: number,
  length: number,
  label: (index: number) => string,
  font: number,
) {
  const step = length / count;
  for (let amount = Math.min(9, count); amount > 0; amount--) {
    const entries = ticks(count, amount).map((i) => {
      const text = label(i);
      const half = font * text.length * 0.31 + 3;
      const center = Math.min(
        716 - half,
        Math.max(start + half - 20, start + (i + 0.5) * step),
      );
      return { i, text, center, half };
    });
    if (
      entries.every(
        (e, k) =>
          !k ||
          e.center - e.half > entries[k - 1].center + entries[k - 1].half + 6,
      )
    )
      return entries;
  }
  return [];
}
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
  const svg = useRef<SVGSVGElement>(null);
  const [font, setFont] = useState(15);
  useLayoutEffect(() => {
    const node = svg.current;
    if (!node) return;
    const update = () => {
      const width = node.getBoundingClientRect().width;
      if (width)
        setFont(
          Math.max(
            7,
            Math.min(22, Math.round(((width > 650 ? 13 : 11) * 720) / width)),
          ),
        );
    };
    const observer = new ResizeObserver(update);
    observer.observe(node);
    update();
    return () => observer.disconnect();
  }, []);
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
              <text
                x="358"
                y={y + 4}
                fontSize={Math.min(font, bucket === "Hour" ? 15 : 19)}
              >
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
        {ticks(rows, Math.min(10, Math.floor(200 / (font * 1.6)))).map((i) => (
          <text
            data-axis="y"
            key={i}
            x="58"
            fontSize={Math.min(font, 55 / (rowLabel(i).length * 0.62))}
            y={10 + font * 0.33 + (i + 0.5) * h}
            textAnchor="end"
          >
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
        {timeTicks(cols, 67, 625, (i) => label(i * rows), font).map(
          ({ i, center, text }) => (
            <text data-axis="x" key={i} x={center} y="251" textAnchor="middle">
              {text}
            </text>
          ),
        )}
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
    const levels = Array.from(
      { length: 5 },
      (_, i) => min + ((max - min) * i) / 4,
    );
    // Keep distinct labels when several ticks round to the same hundredth.
    const tiny = new Set(levels.map(fmt)).size < levels.length;
    const bar = ((horizontal ? 216 : 598) * 0.8) / n / visible.length;
    return (
      <>
        {levels.map((v, t) => {
          const text =
            tiny && v !== 0 ? v.toExponential(2).replace(".", ",") : fmt(v);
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
                data-axis={horizontal ? "x" : "y"}
                fontSize={Math.min(
                  font,
                  (horizontal ? 108 : 78) / (text.length * 0.62),
                )}
                x={horizontal ? 147 + 132 * t : 87}
                y={horizontal ? 262 : y(v) + font * 0.33}
                textAnchor={horizontal ? "middle" : "end"}
              >
                {text}
              </text>
            </g>
          );
        })}
        {horizontal
          ? ticks(n, Math.min(10, Math.floor(205 / (font * 1.65)))).map((i) => (
              <text
                key={i}
                data-axis="y"
                x="136"
                y={22 + font * 0.33 + ((i + 0.5) * 216) / n}
                fontSize={Math.min(font, 124 / (label(i).length * 0.62))}
                textAnchor="end"
              >
                {label(i)}
              </text>
            ))
          : timeTicks(n, 98, 598, label, font).map(({ i, center, text }) => (
              <text
                key={i}
                data-axis="x"
                x={center}
                y="262"
                textAnchor="middle"
              >
                {text}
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
              <rect
                x={98 + j * 206}
                y={304 - font * 0.65}
                width={font * 0.8}
                height={font * 0.8}
                rx="2"
              />
              <text
                x={102 + font + j * 206}
                y="305"
                fontSize={Math.min(font, 18)}
                fill="#35414b"
              >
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
      ref={svg}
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
      fontSize={font}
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
