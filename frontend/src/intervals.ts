export const header = "Zeit;kWh;bar";
export function intervals(raw: string) {
  const rows = raw.trim().split(/\r?\n/);
  if (rows[0] === header) rows.shift();
  if (!rows.length) throw Error("Keine Messwerte gefunden.");
  const data = new Map<number, string>();
  let energy = 0,
    low = Infinity,
    high = 0,
    duplicates = 0;
  for (const [i, row] of rows.entries()) {
    const [stamp, kwh, bar, ...extra] = row
      .trim()
      .replaceAll(",", ".")
      .split(";");
    const time = Date.parse(stamp);
    if (
      extra.length ||
      !/^\d{4}-\d\d-\d\dT\d\d:(00|15|30|45)[+-]\d\d:\d\d$/.test(stamp) ||
      !Number.isFinite(time) ||
      new Date(stamp.slice(0, 16) + "Z").toISOString().slice(0, 16) !==
        stamp.slice(0, 16) ||
      ![kwh, bar].every((v) => /^\d{1,12}(\.\d{1,8})?$/.test(v))
    )
      throw Error(
        "Messwert " +
          (i + 1) +
          " prüfen. Erwartet werden Zeit mit Offset, Intervallverbrauch und Druck.",
      );
    const normalized = [stamp, kwh, bar].join(";");
    if (data.has(time)) {
      if (data.get(time) !== normalized)
        throw Error("Widersprüchliche Werte für " + stamp);
      duplicates++;
      continue;
    }
    data.set(time, normalized);
    energy += Number(kwh);
    low = Math.min(low, Number(bar));
    high = Math.max(high, Number(bar));
  }
  const times = [...data.keys()].sort((a, b) => a - b);
  const gap = (times.at(-1)! - times[0]) / 900000 + 1 - times.length;
  return {
    csv: times.map((t) => data.get(t)).join("\n"),
    energy,
    low,
    high,
    gap,
    count: data.size,
    duplicates,
  };
}
