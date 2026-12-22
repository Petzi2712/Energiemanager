import { test, expect } from "@playwright/test";
import { intervals } from "../src/intervals";

test("Viertelstunden, Zeitumstellung, Lücken und Dubletten", () => {
  const a = "2025-10-26T02:45+02:00;10;7";
  const b = "2025-10-26T02:00+01:00;9,5;6";
  expect(intervals([a, b, a].join("\n"))).toMatchObject({
    gap: 0,
    energy: 19.5,
    duplicates: 1,
  });
  expect(intervals([a, b.replace("02:00", "02:15")].join("\n")).gap).toBe(1);
  expect(() => intervals(a + "\n" + a.replace(";7", ";6"))).toThrow();
});

test("Druckluft • Entwurf, Vergleich und Nachweis", async ({ page }) => {
  test.setTimeout(90000);
  const csrf = await (await page.request.get("/api/auth/csrf")).json();
  const login = await page.request.post("/api/auth/login", {
    headers: { "X-CSRF-TOKEN": csrf.token },
    data: {
      email: "admin@sysdatiq.local",
      password: process.env.E2E_ADMIN_PASSWORD || "Test_Energie_2026!",
    },
  });
  expect(login.ok()).toBeTruthy();
  const customers = await (await page.request.get("/api/customers/")).json();
  const customer = customers.find((x: any) => x.number === "DEMO-001");
  await page.goto("/?customerId=" + customer.id);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Energiemanagement");
  await click("+ Maßnahme anlegen");
  const field = (label: string) => page.getByLabel(label, { exact: true });
  await field("Titel der Maßnahme").fill("Druckluft Nachtabsenkung");
  await field("Messreihe").setInputFiles({
    name: "test.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Zeit;kWh;bar\n2025-01-03T00:00+01:00;950;6"),
  });
  await expect(page.getByText(/950 kWh/)).toBeVisible();
  await click("Speichern");
  await expect(page.getByText("Version 1 gespeichert.")).toBeVisible();
  await click("4 Prüfen");
  await field("Erwartet ohne Maßnahme (kWh)").fill("1000");
  await page.getByRole("button", { name: /Gesamte Messreihe/ }).click();
  await expect(page.getByText(/Differenz 50 kWh.*5 %/)).toBeVisible();
  await click("Weiter ›");
  await click("Speichern");
  await expect(page.getByText("Version 2 gespeichert.")).toBeVisible();
  const download = page.waitForEvent("download");
  await click("Maßnahmenblatt herunterladen (Text)");
  expect((await download).suggestedFilename()).toContain("v2");
  const pdf = page.waitForEvent("download");
  await page.getByRole("link", {name:/Maßnahmenblatt als PDF/}).click();
  expect((await pdf).suggestedFilename()).toContain("v2.pdf");
  await expect(page.getByText("Vollständigkeit für die Bewertung")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await field("Gespeicherte Version").selectOption("1");
  await expect(page.getByText(/schreibgeschützt/)).toBeVisible();
  await click("1 Messen");
  await expect(field("Titel der Maßnahme")).toBeDisabled();
  expect(
    await page.locator("dialog").evaluate((d) => d.scrollWidth - d.clientWidth),
  ).toBeLessThan(3);
});
