import type { Locator, Page } from "@playwright/test";
import { expect, expectFitsSmallScreens, test, type TestUser } from "./fixtures";

async function createParty(user: TestUser): Promise<string> {
  const event = await user.db.from("events").insert({ title: "Birthday", starts_at: "2027-03-05T18:00" }).select("id").single();
  expect(event.error).toBeNull();
  return `/events/${event.data?.id}/guests`;
}

const searchIn = (page: Page): Locator => page.getByRole("combobox", { name: "Add guests" });
const replyFrom = (page: Page, name: string): Locator => page.getByRole("combobox", { name: `Reply from ${name}` });

test("finds an imported contact and invites them", async ({ page, user }) => {
  const contacts = await user.db.from("contacts").insert([
    { name: "Ana García", phone: "+34 600 111 222", google_id: "people/ana" },
    { name: "Luis Pérez", phone: "", google_id: "people/luis" },
  ]);
  expect(contacts.error).toBeNull();
  await page.goto(await createParty(user));

  await searchIn(page).fill("garcia");
  const option = page.getByRole("option", { name: /Ana García/ });
  await expect(page.getByRole("option")).toHaveCount(1);
  expect((await option.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await option.click();

  await expect(replyFrom(page, "Ana García")).toBeVisible();
  await expect(page.getByText("Added: Ana García")).toBeVisible();
  await expect(searchIn(page)).toHaveValue("");
  await expect(searchIn(page)).toBeFocused();
  await searchIn(page).fill("ana");
  await expect(page.getByRole("option", { name: /Ana García.*Already invited/ })).toBeDisabled();
  await page.reload();
  await expect(replyFrom(page, "Ana García")).toBeVisible();
});

test("creates a contact who isn't found, and invites them", async ({ page, user }) => {
  await page.goto(await createParty(user));

  await searchIn(page).fill("Marta");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.getByRole("option", { name: "Create new contact “Marta”" }).click();
  const dialog = page.getByRole("dialog", { name: "New contact" });
  await expect(dialog.getByLabel("Name")).toHaveValue("Marta");
  await dialog.getByLabel("Phone").fill("600 000 000");
  await dialog.getByLabel("Adult or kid").selectOption("child");
  await expectFitsSmallScreens(page, dialog);
  await dialog.getByRole("button", { name: "Create and invite" }).click();

  await expect(dialog).toBeHidden();
  await expect(replyFrom(page, "Marta")).toBeVisible();
  await expect(searchIn(page)).toHaveValue("");
  await expect(searchIn(page)).toBeFocused();
  await page.getByRole("link", { name: "Contacts" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Marta" })).toContainText("600 000 000");
  await expect(page.getByRole("listitem").filter({ hasText: "Marta" })).toContainText("Kid");
});

test("adds nobody when creating the contact is cancelled", async ({ page, user }) => {
  await page.goto(await createParty(user));

  await searchIn(page).fill("Marta");
  await page.getByRole("option", { name: /Create new contact/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();

  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(searchIn(page)).toHaveValue("Marta");
  await expect(page.getByText("Nobody yet")).toBeVisible();
  expect((await user.db.from("contacts").select("id")).data).toEqual([]);
});
