import { expect, expectFitsSmallScreens, test } from "./fixtures";

// A first visit: nothing chosen yet, with a browser in English.
test.use({ storageState: { cookies: [], origins: [] }, locale: "en-US" });

test("opens in Spanish and remembers a switch to English through signing in", async ({ page, createUser, signInLink }) => {
  const { email } = await createUser();
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("heading", { name: "Organiza la fiesta, no la hoja de cálculo" })).toBeVisible();
  await expectFitsSmallScreens(page, page.locator("header, main, footer"));
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Inicia sesión" })).toBeVisible();

  await page.getByRole("button", { name: "English" }).click();

  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Check your email");
  await page.goto(await signInLink(email));
  await expect(page.getByRole("heading", { name: "Your parties" })).toBeVisible();
  await expect(page).toHaveTitle("Your parties | Party Planner");

  await page.getByRole("button", { name: "Español" }).click();
  await expect(page.getByRole("heading", { name: "Tus fiestas" })).toBeVisible();
  await expect(page).toHaveTitle("Tus fiestas | Party Planner");
});

test("plans a party in Spanish and in Mexican pesos", async ({ page, user }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  const main = page.getByRole("main");
  await page.goto("/events/new");
  await page.getByLabel("Nombre de la fiesta").fill("Cumpleaños");
  await page.getByRole("button", { name: "Crear fiesta" }).click();

  await page.getByRole("link", { name: "Añadir ideas" }).click();
  await page.getByRole("searchbox", { name: "Buscar ideas" }).fill("Tortilla");
  await page.getByRole("button", { name: "Añadir «Tortilla» a Comida" }).click();
  await expect(page.getByText("Añadido: Tortilla")).toBeVisible();
  await expectFitsSmallScreens(page, page.locator("header, main, footer"));
  await page.getByRole("link", { name: "Listo · 1 en tu plan" }).click();
  await page.getByRole("button", { name: "Decidir qué se queda" }).click();

  await expect(page.getByLabel("Moneda").last()).toHaveValue("MXN");
  await page.getByLabel("Tu presupuesto").fill("5000");
  await page.getByLabel("Precio de Tortilla").fill("80");
  await page.getByLabel("Precio de Tortilla").blur();
  await expect(page.getByRole("status", { name: "Total" })).toContainText("Quedan $4,920.00");
  await expectFitsSmallScreens(page, main);
  await page.getByRole("button", { name: "Empezar a organizar" }).click();

  await expect(page.getByRole("region", { name: "Proveedores" })).toContainText("0 de 1 reservados");
  await page.getByRole("navigation", { name: "Páginas de la fiesta" }).getByRole("link", { name: "Invitados" }).click();
  await page.getByLabel("Añadir invitados").fill("Ana");
  await page.getByRole("option", { name: "Crear contacto nuevo «Ana»" }).click();
  await page.getByRole("button", { name: "Crear e invitar" }).click();
  await expect(page.getByRole("combobox", { name: "Respuesta de Ana" })).toHaveValue("pending");
  await expectFitsSmallScreens(page, main);
  await page.getByRole("link", { name: "Contactos" }).click();
  await expect(page.getByRole("heading", { name: "Familias y grupos" })).toBeVisible();
  await expectFitsSmallScreens(page, page.locator("header, main, footer"));
});

test("lets a guest reply in Spanish or English", async ({ page, createUser }) => {
  const host = await createUser();
  const event = await host.db
    .from("events")
    .insert({ title: "Cumple de Ana", starts_at: "2027-03-05T18:00" })
    .select("rsvp_token")
    .single();
  await page.goto(`/rsvp/${event.data?.rsvp_token}`);
  await expect(page.getByText("viernes, 5 de marzo de 2027")).toBeVisible();
  await expectFitsSmallScreens(page, page.locator("header, main, footer"));

  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByText("Friday, March 5, 2027")).toBeVisible();
  await page.getByRole("button", { name: "Español" }).click();
  await page.getByLabel("Tu nombre").fill("Luis");
  await page.getByRole("radio", { name: "Allí estaré" }).check();
  await page.getByRole("button", { name: "Enviar respuesta" }).click();

  await expect(page.getByRole("main").getByRole("status")).toContainText("Tu respuesta está guardada");
});

test("explains a wrong address in Spanish", async ({ page }) => {
  await page.goto("/nowhere/at-all");

  await expect(page.getByRole("heading", { name: "No lo hemos encontrado" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
});

test("adds and recommends a vendor in Spanish", async ({ page, user }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  const name = `Mario ${crypto.randomUUID().slice(0, 8)}`;
  await page.goto("/vendors/new");
  await page.getByLabel("Nombre del proveedor").fill(name);
  await page.getByLabel("Ciudad").fill("Málaga");
  await page.getByLabel("¿Qué ofrece?").fill("Tarta");
  await page.getByRole("combobox", { name: "Tipo", exact: true }).fill("comida");
  await page.getByRole("option", { name: "Comida", exact: true }).click();
  await page.getByLabel("Precio de cada uno (opcional)").fill("80");
  await expect(page.getByLabel("Moneda")).toHaveValue("MXN");
  await expectFitsSmallScreens(page, page.locator("header, main, footer"));
  await page.getByRole("button", { name: "Añadir proveedor" }).click();

  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Comunidad");
  await expect(page.getByRole("main")).toContainText("0 recomendaciones");
  await expect(page.getByRole("main")).toContainText("$80.00 cada uno");
  await page.getByRole("button", { name: "Recomendar a un amigo" }).click();
  await expect(page.getByRole("textbox", { name: "Enlace para tu amigo" })).toHaveValue(/\/recommend\//);
  await expectFitsSmallScreens(page, page.locator("header, main, footer"));
});
