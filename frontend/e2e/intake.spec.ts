import { test, expect } from "@playwright/test";

for (const width of [1440, 390])
  test("Erstaufnahme bis zum PDF bei " + width, async ({ page }) => {
    test.setTimeout(100000);
    await page.setViewportSize({ width, height: 844 });
    const csrf = await (await page.request.get("/api/auth/csrf")).json();
    const login = await page.request.post("/api/auth/login", {
      headers: { "X-CSRF-TOKEN": csrf.token },
      data: {
        email: "admin@sysdatiq.local",
        password: process.env.E2E_ADMIN_PASSWORD || "Test_Energie_2026!",
      },
    });
    expect(login.ok()).toBeTruthy();
    await page.goto("/");
    page.on("dialog", (d) => d.accept());
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    const customers = async () => {
      if (width === 390) await button("Menü öffnen");
      await button("Kunden");
    };
    await customers();
    await button("+ Kunde anlegen");
    const number = "GUIDE-" + Date.now();
    const label = (name: string) => page.getByLabel(name, { exact: true });
    await label("Autovervollständigung").uncheck();
    await label("Kundennummer *").fill(number);
    await label("Firmenname *").fill(number);
    await button("Kunde bestätigen und weiter");
    const input = (key: string) => page.locator("#intake-" + key + " input");
    const select = (key: string, value: string) =>
      page.locator("#intake-" + key + " select").selectOption(value);
    const fill = async (values: Record<string, string>) => {
      for (const [k, v] of Object.entries(values)) await input(k).fill(v);
    };
    const next = async () => {
      const dialog = page.getByRole("dialog");
      expect(
        await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThan(3);
      await button("Speichern und weiter");
    };
    await select("goal", "Transparenz");
    await fill({ owner: "Beratung", date: "2026-01-01" });
    await next();
    await fill({ siteNo: "S1", siteName: "Nord", zone: "Europe/Berlin" });
    await button("Später fortsetzen");
    await page.reload();
    await customers();
    await page.getByRole("searchbox").fill(number);
    await button("Öffnen →");
    await button("Erstaufnahme fortsetzen / ergänzen");
    await expect(input("zone")).toHaveValue("Europe/Berlin");
    await expect(input("zone")).not.toHaveAttribute("list", /.+/);
    await label("Autovervollständigung").check();
    await expect(input("zone")).toHaveAttribute("list", "suggest-zone");
    await button("Standort übernehmen");
    await fill({ buildingNo: "B1", buildingName: "Halle" });
    await button("Gebäude übernehmen");
    await next();
    await fill({
      supplier: "Stadtwerke",
      reference: "R-1",
      amount: "0",
      from: "2025-01-01",
      to: "2025-12-31",
    });
    await select("medium", "Electricity");
    await select("unit", "kWh");
    await button("Beleg speichern");
    await expect(page.getByText(/R-1 · v1/)).toBeVisible();
    await next();
    await fill({ pointNo: "P1", pointName: "Bezug" });
    for (const title of [
      "2 · Messkonzept",
      "3 · Gerät und Faktor",
      "4 · Erste Ablesung",
    ])
      await page.getByText(title, { exact: true }).click();
    await select("meterMedium", "Electricity");
    await select("meterUnit", "kWh");
    await select("direction", "Import");
    await fill({
      interval: "30",
      serial: "D1",
      factor: "1",
      resolution: "1",
      decimals: "0",
      start: "2026-01-01T10:00",
      initial: "0",
    });
    await button("Messstelle übernehmen");
    await expect(page.getByText(/Bezug · Stand 0/)).toBeVisible();
    await next();
    await fill({
      assetNo: "LED",
      assetName: "Licht",
      category: "LED",
      count: "24",
      watts: "150",
      duration: "2000",
      load: "1",
      source: "Datenblatt",
    });
    await expect(page.getByText(/7200 kWh/)).toBeVisible();
    await button("Verbraucher übernehmen");
    await next();
    await fill({ reader: "Muster", next: "2099-01-01" });
    await next();
    await expect(page.getByText(/Fläche klären/).first()).toBeVisible();
    await fill({
      task: "Interne Rückfrage",
      taskOwner: "Leitung",
      due: "2099-01-02",
    });
    await button("Aufgabe hinzufügen");
    await expect(page.getByText(/Offen · Interne Rückfrage/)).toBeVisible();
    await next();
    await fill({ handover: "Standort gemeinsam geprüft" });
    await button("Pilot freigeben und Bericht archivieren");
    const file = page.waitForEvent("download");
    await button("Aufnahmebericht herunterladen");
    expect((await file).suggestedFilename()).toContain(".pdf");
    const rows = await (await page.request.get("/api/customers/")).json();
    const id = rows.find((x: { number: string }) => x.number === number).id;
    const draft = await (
      await page.request.get("/api/intakes/" + id + "/")
    ).json();
    expect(draft.status).toBe("Für Pilot freigegeben");
    const snapshot = await (
      await page.request.get(
        "/api/reports/" + id + "/generated/" + draft.reportId + "/snapshot",
      )
    ).text();
    expect(snapshot).not.toContain("Interne Rückfrage");
    expect(snapshot).toContain("7200");
  });
