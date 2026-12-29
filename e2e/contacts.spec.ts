import { expect, expectFitsSmallScreens, test } from "./fixtures";

test("plans a family with a kid who has no phone and invites them to a party", async ({ page, user }) => {
  const contacts = await user.db.from("contacts").insert([
    { name: "Ana García", phone: "+34 600 111 222" },
    { name: "Luis Pérez", phone: "" },
  ]);
  expect(contacts.error).toBeNull();
  const event = await user.db.from("events").insert({ title: "Birthday", starts_at: "2027-03-05T18:00", step: "planning" }).select("id").single();

  await page.goto("/events");
  await page.getByRole("link", { name: "Contacts" }).click();
  await page.getByRole("button", { name: "New group" }).click();
  await page.getByLabel("Group name").fill("The Garcías");
  await page.getByLabel("Find contacts").fill("garcia");
  await page.getByRole("checkbox", { name: /Ana García/ }).check();
  await page.getByLabel("Name of someone new").fill("Sofi");
  await page.getByLabel("Adult or kid").selectOption("child");
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await page.getByRole("button", { name: "Save group" }).click();

  const group = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "The Garcías" }) });
  await expect(group).toContainText("1 adult, 1 kid");
  await expect(group).toContainText("Sofi");

  await page.goto(`/events/${event.data?.id}`);
  await page.getByRole("heading", { name: "Guests" }).click();
  await page.getByText("Invite from contacts").click();
  await page.getByRole("checkbox", { name: /The Garcías/ }).check();
  await expectFitsSmallScreens(page, page.getByRole("group").filter({ hasText: "Invite from contacts" }).last());
  await page.getByRole("button", { name: "Invite 1" }).click();

  await expect(page.getByRole("combobox", { name: "Reply from The Garcías" })).toBeVisible();
  await expect(page.getByText("(party of 2)")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /^The Garcías/ })).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: /Sofi.*Already invited with The Garcías/ })).toBeVisible();
});

test("adds, edits and removes a contact by hand", async ({ page, user }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  await page.goto("/contacts");

  await page.getByText("Add a contact").click();
  await page.getByLabel("Name", { exact: true }).fill("Grandma");
  await page.getByLabel("Phone").fill("600 000 000");
  await page.getByRole("button", { name: "Add contact" }).click();
  await page.getByRole("button", { name: "Edit Grandma" }).click();
  await page.getByRole("textbox", { name: "Name", exact: true }).last().fill("Grandma Rosa");
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await page.getByRole("button", { name: "Save contact" }).click();
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Remove Grandma Rosa" }).click();

  await expect(page.getByText("No contacts yet")).toBeVisible();
});

test("asks Google for read-only contacts and recovers when the user cancels", async ({ page, user }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  let consent = new URLSearchParams();
  await page.route("https://accounts.google.com/**", async (route) => {
    consent = new URL(route.request().url()).searchParams;
    const back = `${consent.get("redirect_uri")}?error=access_denied&state=${consent.get("state")}`;
    await route.fulfill({ contentType: "text/html", body: `<script>location.replace(${JSON.stringify(back)})</script>` });
  });

  await page.goto("/contacts");
  await page.getByRole("button", { name: "Import from Google" }).click();

  await expect(page.getByText("Import cancelled")).toBeVisible();
  expect(consent.get("scope")).toBe("https://www.googleapis.com/auth/contacts.readonly");
  expect(consent.get("redirect_uri")).toBe("http://localhost:3200/contacts/google/callback");
});
