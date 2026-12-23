import { test, expect, type Page } from "@playwright/test";
async function post(page: Page, path: string, data: object) {
  const token = (await (await page.request.get("/api/auth/csrf")).json()).token;
  const r = await page.request.post("/api/" + path, {
    headers: { "X-CSRF-TOKEN": token },
    data,
  });
  expect(r.ok(), await r.text()).toBeTruthy();
  return r.json();
}
for (const width of [1440, 390])
  test(
    "Übersicht, Ableselisten, Sortierung, Aktivitäten und Zählerachsen " +
      width,
    async ({ page }) => {
      test.setTimeout(90000);
      await page.setViewportSize({ width, height: 1000 });
      await post(page, "auth/login", {
        email: "admin@sysdatiq.local",
        password: process.env.E2E_ADMIN_PASSWORD || "Test_Energie_2026!",
      });
      const tag = Date.now().toString();
      const customer = await post(page, "customers/", {
        name: "Werk an der Elbe",
        number: "W14-" + tag,
      });
      const site = (
        await post(page, "technical/" + customer.id + "/nodes", {
          kind: "Site",
          number: "HH-1",
          name: "Betrieb Nord",
        })
      ).node;
      const meter = await post(page, "meters/?customerId=" + customer.id, {
        number: "AUTO",
        name: "Lüftung Montage",
        nodeId: site.id,
        device: { number: "M-401", factor: 1.12345 },
        initialValue: 0,
        at: "2025-01-01T00:00:00Z",
        maxDailyConsumption: 1,
      });
      for (const [at, value] of [
        ["2025-01-10T00:00:00Z", 120],
        ["2025-02-01T00:00:00Z", 480],
      ]) {
        await post(page, "meters/" + meter.id + "/readings", {
          at,
          value,
          confirmWarning: true,
          reason: "Hoher Verbrauch geprüft",
        });
      }
      for (const i of [2, 10, 1])
        await post(page, "fleet/" + customer.id + "/", {
          siteId: site.id,
          name: "Transporter " + i,
          number: "F-" + i,
          plate: "HH-S " + i,
          model: "Typ " + i,
          initialMileage: i * 1000,
        });
      await page.route("**/api/updates/**", (r) =>
        r.fulfill({
          json: {
            current: "1.4.0",
            latest: "1.5.0",
            upgrade: true,
            offer: null,
          },
        }),
      );
      await page.goto("/?customerId=" + customer.id);
      const nav = async (name: string) => {
        if (width < 760)
          await page.getByRole("button", { name: "Menü öffnen" }).click();
        await page
          .getByRole("navigation")
          .getByRole("button", { name, exact: true })
          .click();
      };
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const fits = async () =>
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
        ).toBeLessThan(3);
      const capture = async (name: string) =>
        page.screenshot({
          path: "../artifacts/" + name + "-" + width + ".png",
        });
      await expect(page.locator("nav svg.category-icon")).toHaveCount(10);
      await expect(page.locator(".update-icon")).toBeVisible();
      const issues = page.locator(".issue-stat");
      await expect(issues.first().locator("strong")).toHaveText("1");
      await expect(issues.last().locator("strong")).toHaveText("2");
      await capture("uebersicht");
      await fits();
      await issues.first().click();
      await expect(page.getByRole("dialog")).toContainText("Betrieb Nord");
      await button("Dialog schließen").click();
      await issues.last().click();
      await expect(page.getByRole("dialog").locator("tbody tr")).toHaveCount(1);
      await expect(page.getByRole("dialog")).toContainText("2 Messwerte");
      await capture("ableseliste");
      await page
        .getByRole("dialog")
        .getByRole("button", { name: /Lüftung Montage/ })
        .click();
      await expect(page.locator(".meter-kpis")).toContainText("524,28 kWh");
      await expect(page.locator(".meter-kpis")).not.toContainText(/,\d{3}/);
      await button("Mengen je Zeitraum in Auswertungen öffnen").click();
      const config = page.locator(".consumption-config");
      const checkAxes = async () => {
        await expect(page.locator("[data-axis=x]").first()).toBeVisible();
        const overlaps = await page
          .locator("svg.meter-plot")
          .evaluate((svg) => {
            const area = svg.getBoundingClientRect();
            const items = Array.from(
              svg.querySelectorAll("text[data-axis]"),
            ).map((a) => a.getBoundingClientRect());
            return items.filter(
              (a, i) =>
                a.left < area.left - 1 ||
                a.right > area.right + 1 ||
                items
                  .slice(i + 1)
                  .some(
                    (b) =>
                      a.left < b.right &&
                      a.right > b.left &&
                      a.top < b.bottom &&
                      a.bottom > b.top,
                  ),
            ).length;
          });
        expect(overlaps).toBe(0);
        await fits();
      };
      await checkAxes();
      await capture("achsen");
      for (const chart of ["line", "horizontal", "heat"]) {
        await config.locator("summary").click();
        await page
          .getByLabel("Diagrammart", { exact: true })
          .selectOption(chart);
        await page
          .getByLabel("Balken gruppieren nach", { exact: true })
          .selectOption("Hour");
        await button("Zeitraum übernehmen").click();
        await expect(
          page.locator('[data-chart="' + chart + '"]'),
        ).toBeVisible();
        await checkAxes();
      }
      await nav("Fuhrpark");
      const first = page.locator("tbody tr").first();
      await expect(first).toContainText("Transporter 1");
      await button("Fahrzeug").click();
      await expect(first).toContainText("Transporter 10");
      for (const name of ["Kennzeichen", "Technik", "Standort", "Attribute"]) {
        await button(name).click();
        await expect(
          page.getByRole("columnheader").filter({ has: button(name) }),
        ).toHaveAttribute("aria-sort", "ascending");
        await button(name).click();
        await expect(
          page.getByRole("columnheader").filter({ has: button(name) }),
        ).toHaveAttribute("aria-sort", "descending");
      }
      await expect(first).toContainText("10.000 km");
      await capture("fuhrpark");
      await fits();
      await nav("Aktivitäten");
      await page
        .getByLabel("Aktivitäten durchsuchen", { exact: true })
        .fill("TRansporter 10");
      await button("Filtern").click();
      await expect(page.locator("tbody tr")).toHaveCount(1);
      await button("Ausblenden").click();
      await expect(page.locator("tbody tr")).toHaveCount(0);
      await page.getByLabel("Ausgeblendete anzeigen").check();
      await button("Einblenden").click();
      await button("Filter zurücksetzen").click();
      await page
        .getByLabel("Aktion", { exact: true })
        .selectOption("Fahrzeug.Angelegt");
      await button("Filtern").click();
      await expect(page.locator("tbody tr")).toHaveCount(3);
      await capture("aktivitaeten");
      await fits();
      await nav("Benutzer");
      await expect(page.locator(".user-actions")).not.toHaveCount(0);
      await fits();
    },
  );
