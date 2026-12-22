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
      current:"1.2.0", latest:"1.3.0", upgrade:true,
      offer:{latest:"1.3.0",ticket:"test",previous:"1.1.0",message:"Verbunden",busy:false,commit:"a".repeat(40)}
    }});
  });
  await page.goto("/");
  await expect(page.getByText("Version 1.3.0 ist auf GitHub verfügbar.")).toBeVisible();
  await page.getByRole("button",{name:"Rollback auf 1.1.0"}).click();
  await expect(page.getByRole("dialog")).toContainText("Änderungen seit dem Update");
  await page.getByRole("button",{name:"Abbrechen"}).click();
  await page.getByRole("button",{name:"Auf 1.3.0 aktualisieren"}).click();
  expect(actions).toHaveLength(0);
  await page.getByRole("button",{name:"Update starten"}).click();
  await expect(page.getByText(/Auftrag bestätigt/)).toBeVisible();
  expect(actions).toEqual([{ticket:"test",action:"update",version:"1.3.0"}]);
});
