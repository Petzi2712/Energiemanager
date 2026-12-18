import { test, expect, type Page } from "@playwright/test";

test("Verlorene Speicherantwort und konkurrierender Tab", async ({
  page,
  context,
}) => {
  test.setTimeout(75000);
  const post = async (path: string, data: object) => {
    const csrf = await (await page.request.get("/api/auth/csrf")).json();
    const response = await page.request.post("/api/" + path, {
      headers: { "X-CSRF-TOKEN": csrf.token },
      data,
    });
    expect(response.ok()).toBeTruthy();
    return response.json();
  };
  await post("auth/login", {
    email: "admin@sysdatiq.local",
    password: process.env.E2E_ADMIN_PASSWORD || "Test_Energie_2026!",
  });
  const number = "RETRY-" + Date.now();
  const customer = await post("customers/", { number, name: "Doppeltest" });
  const uri = "/api/intakes/" + customer.id + "/";
  const read = async () => (await page.request.get(uri)).json();
  const open = async (tab: Page) => {
    await tab.goto("/");
    const click = (name: string) =>
      tab.getByRole("button", { name, exact: true }).click();
    await click("Kunden");
    await tab.getByRole("searchbox").fill(number);
    await click("Öffnen →");
    await click("Erstaufnahme fortsetzen / ergänzen");
    return tab.getByLabel("Betreuer", { exact: true });
  };
  const editor = await open(page);
  await expect(editor).toBeVisible();
  await page.route("**" + uri, async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    const response = await route.fetch();
    expect(response.ok()).toBeTruthy();
    await route.abort("connectionreset");
  });
  await editor.fill("Bestätigt");
  await expect(page.getByRole("alert")).toBeVisible({ timeout: 12000 });
  expect((await read()).version).toBe(1);
  await page.unroute("**" + uri);
  await page.getByRole("button", { name: "Speichern wiederholen" }).click();
  await expect(page.getByText(/Gespeichert um/)).toBeVisible();
  expect((await read()).version).toBe(1);
  const other = await context.newPage();
  const second = await open(other);
  await expect(second).toHaveValue("Bestätigt");
  await editor.fill("Neue Betreuung");
  await expect
    .poll(async () => (await read()).version, { timeout: 10000 })
    .toBe(2);
  await second.fill("Veraltete Fassung");
  await expect(other.getByRole("alert")).toContainText("Anderer Bearbeiter", {
    timeout: 12000,
  });
  expect((await read()).answers.owner).toBe("Neue Betreuung");
});
