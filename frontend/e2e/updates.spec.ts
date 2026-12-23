import { test, expect } from "@playwright/test";

test("Version anzeigen, abbrechen und nur bestätigten Stand anfordern",async({page})=>{
  const csrf = await (await page.request.get("/api/auth/csrf")).json();
  const login = await page.request.post("/api/auth/login",{
    headers:{"X-CSRF-TOKEN":csrf.token},
    data:{email:"admin@sysdatiq.local",password:process.env.E2E_ADMIN_PASSWORD || "Test_Energie_2026!"}
  });
  expect(login.ok()).toBeTruthy();
  const actions:unknown[]=[];
  // No real update commands are sent even if a helper is running on the test host.
  await page.route("**/api/updates/",async route=>{
    const command=route.request();
    if(command.method()==="POST"){
      actions.push(command.postDataJSON());
      await route.fulfill({status:202,body:""});
    } else await route.fulfill({json:{
      current:"1.3.0", latest:"1.4.0", upgrade:true,
      offer:{latest:"1.4.0",ticket:"test",previous:"1.1.0",message:"Verbunden",busy:false,commit:"a".repeat(40)}
    }});
  });
  await page.goto("/");
  const settings = page.getByRole("button",{name:"Einstellungen",exact:true});
  const updates = page.getByRole("heading",{name:"Software-Updates · 1.3.0"});
  const notice = page.getByRole("button",{name:"Zu den Einstellungen"});
  await expect(notice).toBeVisible();
  await expect(updates).toHaveCount(0);
  await expect(page.getByRole("button",{name:/^Rollback auf/})).toHaveCount(0);
  await notice.click();
  await expect(page.getByRole("heading",{name:"Einstellungen",exact:true})).toBeVisible();
  await expect(updates).toBeVisible();
  await page.getByRole("navigation").getByRole("button",{name:"Übersicht"}).click();
  await expect(notice).toBeVisible();
  await settings.click();
  await expect(updates).toBeVisible();
  await expect(page.getByText("Version 1.4.0 ist auf GitHub verfügbar.")).toBeVisible();
  await page.getByRole("button",{name:"Rollback auf 1.1.0"}).click();
  await expect(page.getByRole("dialog")).toContainText("Änderungen seit dem Update");
  await page.getByRole("button",{name:"Abbrechen"}).click();
  await page.getByRole("button",{name:"Auf 1.4.0 aktualisieren"}).click();
  expect(actions).toHaveLength(0);
  await page.getByRole("button",{name:"Update starten"}).click();
  await expect(page.getByText(/Auftrag bestätigt/)).toBeVisible();
  expect(actions).toEqual([{ticket:"test",action:"update",version:"1.4.0"}]);
});

test("Einrichtung und Versionsprüfung im Hintergrund ohne Installation",async({page})=>{
  const csrf = await (await page.request.get("/api/auth/csrf")).json();
  const login = await page.request.post("/api/auth/login",{
    headers:{"X-CSRF-TOKEN":csrf.token},
    data:{email:"admin@sysdatiq.local",password:process.env.E2E_ADMIN_PASSWORD || "Test_Energie_2026!"}
  });
  expect(login.ok()).toBeTruthy();
  let connected=false;
  const actions:unknown[]=[];
  await page.route("**/api/updates/",async route=>{
    const command=route.request();
    if(command.method()==="POST"){
      actions.push(command.postDataJSON());
      await route.fulfill({status:202,body:""});
    } else await route.fulfill({json:{
      current:"1.3.0",latest:actions.length?"1.4.0":"1.3.0",upgrade:!!actions.length,
      offer:connected?{ticket:actions.length?"next":"start",previous:null,message:"",busy:false,
        checkedAt:1780000000,mode:"background",commit:"a".repeat(40)}:null
    }});
  });
  await page.goto("/?settings=updates");
  await page.getByText("Windows-Verbindung einrichten").click();
  await expect(page.getByText("sysDATIQ-Setup.pyw")).toBeVisible();
  await expect(page.getByText(/Update-Start.cmd|PowerShell/)).toHaveCount(0);
  connected=true;
  await page.getByRole("button",{name:"Status abrufen"}).click();
  await expect(page.getByText(/Hintergrunddienst verbunden/)).toBeVisible();
  await page.getByRole("button",{name:"Jetzt prüfen"}).click();
  await expect(page.getByRole("button",{name:"Auf 1.4.0 aktualisieren"})).toBeVisible();
  expect(actions).toEqual([{ticket:"start",action:"check",version:"1.3.0"}]);
});
