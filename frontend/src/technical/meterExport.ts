import { download } from "../api";
import { charts } from "../Monthly";
import type { Scale, Series } from "./Consumption";

export type Format = "jpeg" | "pdf" | "xlsx";
export async function exportMeterChart(
  svg: SVGSVGElement,
  data: Series,
  id: string,
  scale: Scale,
  range: string,
  status: string,
  format: Format,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 1800;
  canvas.height = 1080;
  const g = canvas.getContext("2d");
  if (!g)
    throw new Error("Diagrammausgabe ist in diesem Browser nicht verfügbar.");
  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(svg)], {
      type: "image/svg+xml;charset=utf-8",
    }),
  );
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 1800, 1080);
    g.fillStyle = "#ec781a";
    g.fillRect(46, 45, 9, 92);
    g.fillStyle = "#323c46";
    g.font = "bold 42px Arial";
    g.fillText(data.name + " · " + data.number, 80, 81, 1430);
    g.fillText("sysDATIQ", 1530, 81);
    g.font = "30px Arial";
    g.fillText(
      charts[scale.chart] + " · " + data.unit + " · " + range,
      80,
      132,
      1650,
    );
    g.drawImage(img, 36, 165, 1728, 787.2);
    g.font = "27px Arial";
    g.fillText(status, 65, 1018, 1670);
  } finally {
    URL.revokeObjectURL(url);
  }
  if (format === "jpeg") {
    const localDate = new Intl.DateTimeFormat("sv-SE", {
      timeZone: data.timeZone,
    });
    const stamp = (value: string) =>
      localDate.format(new Date(value)).replaceAll("-", "");
    const link = document.createElement("a");
    link.download =
      "Zaehler-" +
      data.number +
      "-" +
      stamp(data.from) +
      "-" +
      stamp(data.to) +
      ".jpg";
    link.href = canvas.toDataURL("image/jpeg", 0.96);
    link.click();
    return;
  }
  await download(
    "/meters/" + id + "/series/export",
    "Diagramm." + format,
    "POST",
    {
      from: data.from,
      to: data.to,
      bucket: data.bucket,
      register: data.register,
      chart: scale.chart,
      maximum: scale.maximum ? Number(scale.maximum) : null,
      format,
      dataId: data.dataId,
      image: canvas.toDataURL("image/png").split(",")[1],
    },
  );
}
