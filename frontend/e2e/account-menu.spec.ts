import {test, expect} from "@playwright/test";

for (const width of [1440,390]) {
  test("Benutzermenü und direkte Abmeldung bei "+width+" px",async ({page})=>{
    await page.setViewportSize({width,height:820});
    const csrf=await (await page.request.get("/api/auth/csrf")).json();
    const response=await page.request.post("/api/auth/login",{
      headers:{"X-CSRF-TOKEN":csrf.token},
      data:{email:"admin@sysdatiq.local",password:process.env.E2E_ADMIN_PASSWORD || "Test_Energie_2026!"}
    });
    expect(response.ok()).toBeTruthy();
    await page.goto("/");
    const trigger=page.getByRole("button",{name:"Mein Konto öffnen"});
    const menu=page.getByRole("group",{name:"Benutzerkonto"});
    const logout=page.getByRole("button",{name:"Abmelden",exact:true});
    await expect(trigger).toBeVisible();
    await expect(logout).toHaveCount(0);
    await trigger.click();
    await expect(logout).toBeVisible();
    await expect(page.getByRole("heading",{name:"Übersicht",exact:true})).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded","true");
    const box=await menu.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x+box!.width).toBeLessThanOrEqual(width);
    await page.keyboard.press("Escape");
    await expect(logout).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await trigger.press("Enter");
    await page.locator("h1").click();
    await expect(menu).toHaveCount(0);
    await trigger.click();
    await menu.getByRole("button",{name:"Einstellungen"}).click();
    await expect(page.getByRole("heading",{name:"Einstellungen",exact:true})).toBeVisible();
    await expect(logout).toHaveCount(0);
    await trigger.click();
    await logout.click();
    await expect(page.getByRole("heading",{name:"Anmelden",exact:true})).toBeVisible();
    expect((await page.request.get("/api/auth/me")).status()).toBe(401);
  });
}

test("Kundenkonto kann sich abmelden und sieht keine Updateverwaltung",async({page})=>{
  const csrf=await (await page.request.get("/api/auth/csrf")).json();
  const response=await page.request.post("/api/auth/login",{
    headers:{"X-CSRF-TOKEN":csrf.token},
    data:{email:"lesen@weserpark.example",password:process.env.E2E_READER_PASSWORD || "Test_Energie_2026!"}
  });
  expect(response.ok()).toBeTruthy();
  await page.goto("/?settings=updates");
  await expect(page.getByRole("heading",{name:"Einstellungen",exact:true})).toBeVisible();
  await expect(page.getByRole("heading",{name:/Software-Updates/})).toHaveCount(0);
  expect((await page.request.get("/api/updates/")).status()).toBe(403);
  await page.getByRole("button",{name:"Mein Konto öffnen"}).click();
  await page.getByRole("button",{name:"Abmelden",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Anmelden",exact:true})).toBeVisible();
});
