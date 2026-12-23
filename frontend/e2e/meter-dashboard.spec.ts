import { test, expect } from "@playwright/test";
test.use({
  locale: "de-DE",
  timezoneId: "Europe/Berlin",
  viewport: { width: 1600, height: 1280 },
});

test("Ordner, Technologiesymbole, Diagramme, OBIS, Skalierung und Download", async ({
  page,
}) => {
  test.setTimeout(90000);
  const post = async (path: string, data: object) => {
    const token = (await (await page.request.get("/api/auth/csrf")).json())
      .token;
    const r = await page.request.post("/api/" + path, {
      headers: { "X-CSRF-TOKEN": token },
      data,
    });
    expect(r.ok(), await r.text()).toBeTruthy();
    return r.json();
  };
  await post("auth/login", {
    email: "admin@sysdatiq.local",
    password: process.env.E2E_ADMIN_PASSWORD || "Test_Energie_2026!",
  });
  const customer = await post("customers/", {
    number: "DG-" + Date.now(),
    name: "Werk am Hafen",
  });
  const nodes = "technical/" + customer.id + "/nodes";
  const site = (
    await post(nodes, { number: "S-01", name: "Werk Nord", kind: "Site" })
  ).node;
  const hall = (
    await post(nodes, {
      number: "G-01",
      name: "Produktionshalle",
      kind: "Building",
      parentId: site.id,
    })
  ).node;
  const at = "2025-01-01T23:00:00Z";
  const meter = (nodeId: string, name: string, number: string, extra = {}) =>
    post("meters/?customerId=" + customer.id, {
      number: "AUTO",
      at,
      nodeId,
      name,
      device: { number },
      initialValue: 0,
      ...extra,
    });
  const root = await meter(site.id, "Netzanschluss", "Z-100", {
    bidirectional: true,
    initialExportValue: 0,
  });
  await meter(hall.id, "PV Dach West", "Z-200");
  await meter(hall.id, "Frischwasser", "Z-300", {
    medium: "Water",
    unit: "m³",
    quantity: "Volumen",
  });
  let value = 0,
    feed = 0;
  for (let i = 1; i <= 30; i++) {
    value += [120, 165, 184, 80, 40, 52, 157][i % 7] + ((i * 7) % 29);
    feed += (i * 11) % 25;
    await post("meters/" + root.id + "/readings", {
      at: new Date(Date.parse(at) + 86400000 * i).toISOString(),
      value,
      exportValue: feed,
    });
  }
  await page.goto("/?customerId=" + customer.id);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Zähleranlagenbaum");
  const tree = page.locator(".structure-tree");
  for (const tech of ["Photovoltaik", "Strom", "Wasser"])
    await expect(tree.locator('[data-technology="' + tech + '"]')).toHaveCount(
      1,
    );
  await tree.getByRole("button", { name: /^Produktionshalle/ }).click();
  for (const name of ["Fertigung", "Druckluft"]) {
    await click("+ Unterordner");
    await page.getByLabel("Ordnername *", { exact: true }).fill(name);
    await click("Ordner speichern");
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  }
  for (const [action, name, number] of [
    ["+ Messstelle zuordnen", "Kompressoren", "Z-400"],
    ["+ Unterzähler", "Kompressor 1", "Z-401"],
  ]) {
    await click(action);
    const dialog = page.getByRole("dialog");
    await expect(
      dialog
        .getByLabel("Zuordnung im Anlagenkataster")
        .locator("option:checked"),
    ).toContainText("Druckluft");
    if (action === "+ Unterzähler")
      await expect(
        dialog.getByLabel("Übergeordnete Messstelle").locator("option:checked"),
      ).toHaveText("Kompressoren");
    await dialog
      .getByLabel("Messstellenbezeichnung *", { exact: true })
      .fill(name);
    await dialog.getByLabel("Zählernummer *", { exact: true }).fill(number);
    await click("Messstelle speichern");
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  }
  await page.reload();
  await click("Zähleranlagenbaum");
  const folder = tree
    .locator("details")
    .filter({
      has: page.getByRole("button", { name: "Fertigung", exact: true }),
    })
    .last();
  await expect(folder).toContainText("Druckluft");
  await expect(folder).toContainText("Kompressor 1");
  await click("Unterzähler von Kompressoren");
  await expect(folder.getByText("Kompressor 1")).toBeHidden();
  await click("Unterzähler von Kompressoren");
  await folder.locator(":scope > summary > svg").click();
  await expect(tree.getByText("Druckluft")).toBeHidden();
  await folder.locator(":scope > summary > svg").click();
  await tree.getByRole("button", { name: /^Netzanschluss/ }).click();
  await expect(page.locator(".meter-plot")).toHaveCount(4);
  await expect(page.locator(".meter-kpis")).toContainText(
    value.toLocaleString("de-DE") + " kWh",
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: "../artifacts/zaehlerbaum.png" });
  await click("Baum einklappen");
  await expect(tree).toBeHidden();
  await click("Baum anzeigen");
  await expect(tree).toBeVisible();
  await page.getByLabel("Zählwerk", { exact: true }).selectOption("feed");
  await expect(page.locator(".meter-kpis")).toContainText(
    feed.toLocaleString("de-DE") + " kWh",
  );
  await click("Heatmap in Auswertungen öffnen");
  await expect(
    page.locator('.meter-analysis [data-chart="heat"]'),
  ).toBeVisible();
  await expect(page.getByLabel("Zählwerk", { exact: true })).toHaveValue(
    "feed",
  );
  const config = page.locator(".consumption-config");
  await config.locator("summary").click();
  await page
    .getByLabel("Balken gruppieren nach", { exact: true })
    .selectOption("Week");
  await page.getByLabel("Skalenmaximum (kWh)", { exact: true }).fill("150");
  await page
    .getByLabel("Diagrammart", { exact: true })
    .selectOption("horizontal");
  await click("Zeitraum übernehmen");
  await expect(config).not.toHaveAttribute("open", "");
  await expect(page.locator(".meter-plot")).toContainText("150");
  await page.screenshot({ path: "../artifacts/auswertung.png" });
  for (const [name, extension, signature] of [
    ["JPEG", "jpg", "ffd8"],
    ["PDF", "pdf", "25504446"],
    ["Excel", "xlsx", "504b"],
  ]) {
    const pending = page.waitForEvent("download", { timeout: 12000 });
    await click(name);
    const file = await pending;
    await file.saveAs("../artifacts/diagramm." + extension);
    const chunks: Buffer[] = [];
    for await (const chunk of await file.createReadStream())
      chunks.push(Buffer.from(chunk));
    expect(Buffer.concat(chunks).toString("hex").startsWith(signature)).toBe(
      true,
    );
  }
  await config.locator("summary").click();
  await page.getByLabel("Diagrammart", { exact: true }).selectOption("pie");
  await click("Zeitraum übernehmen");
  await expect(page.locator('[data-chart="pie"] .meter-plot path')).toHaveCount(
    5,
  );
  await click("← Zum Zähler");
  await expect(page.locator(".meter-kpis")).toContainText(
    feed.toLocaleString("de-DE") + " kWh",
  );
  for (const title of [
    "Mengen je Zeitraum",
    "Zeitverlauf",
    "Anteile nach Zeitraum",
  ]) {
    await click(title + " in Auswertungen öffnen");
    await expect(page.locator(".meter-analysis .meter-plot")).toBeVisible();
    await click("← Zum Zähler");
  }
  await page.setViewportSize({ width: 390, height: 900 });
  await expect(page.locator(".meter-plot")).toHaveCount(4);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThan(3);
});
