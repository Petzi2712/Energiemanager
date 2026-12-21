import { test, expect } from "@playwright/test";

test("Standortzähler vor Gebäude, Unterzähler, OBIS und Kundenlöschung", async ({
  page,
}) => {
  const post = async (path: string, data: object) => {
    const csrf = await (await page.request.get("/api/auth/csrf")).json();
    const r = await page.request.post("/api/" + path, {
      headers: { "X-CSRF-TOKEN": csrf.token },
      data,
    });
    expect(r.ok(), await r.text()).toBeTruthy();
    return r.json();
  };
  await post("auth/login", {
    email: "admin@sysdatiq.local",
    password: process.env.E2E_ADMIN_PASSWORD || "Test_Energie_2026!",
  });
  const number = "BAUM-" + Date.now();
  const customer = await post("customers/", { number, name: number });
  const nodes = "technical/" + customer.id + "/nodes";
  const site = (
    await post(nodes, { number: "S1", name: "Betrieb", kind: "Site" })
  ).node;
  const hall = (
    await post(nodes, {
      number: "G1",
      name: "Waschhalle",
      kind: "Building",
      parentId: site.id,
    })
  ).node;
  const meters = "meters/?customerId=" + customer.id;
  const base = { number: "AUTO", at: "2025-01-01T10:00:00Z", initialValue: 0 };
  const root = await post(meters, {
    ...base,
    nodeId: site.id,
    name: "Netzanschluss",
    device: { number: "Z1" },
    bidirectional: true,
    initialExportValue: 0,
  });
  await post(meters, {
    ...base,
    nodeId: hall.id,
    name: "Pumpe",
    parentPointId: root.id,
    device: { number: "Z2" },
  });
  await page.goto("/?customerId=" + customer.id);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Zähleranlagenbaum");
  const tree = page.locator(".structure-tree");
  await expect(tree).toContainText("MS-000001");
  const text = await tree.innerText();
  expect(text.indexOf("Waschhalle")).toBeGreaterThan(
    text.indexOf("Netzanschluss"),
  );
  await click("Unterzähler von Netzanschluss");
  await expect(
    tree.locator(".tree-item").filter({ hasText: "Pumpe" }),
  ).toBeHidden();
  await click("Unterzähler von Netzanschluss");
  await expect(
    tree.locator(".tree-item").filter({ hasText: "Pumpe" }),
  ).toBeVisible();
  await tree.locator(".tree-item").filter({ hasText: "Netzanschluss" }).click();
  await page.getByLabel("Bezug 1.8.0 (kWh) *", { exact: true }).fill("45");
  await page.getByLabel("Einspeisung 2.8.0 (kWh) *", { exact: true }).fill("8");
  await click("Zählerstand speichern");
  await expect(page.locator(".meter-summary")).toContainText("2.8.0 · 8 kWh");
  await click("Kunden");
  await click("Öffnen →");
  page.once("dialog", (d) => d.accept());
  await click("Kunde löschen");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(
    page.getByRole("cell", { name: number, exact: true }),
  ).toHaveCount(0);
  expect(
    (await page.request.get("/api/customers/" + customer.id)).status(),
  ).toBe(404);
});
