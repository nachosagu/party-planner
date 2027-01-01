import type { Locator, Page } from "@playwright/test";
import { expect, expectFitsSmallScreens, test, type TestUser } from "./fixtures";

async function createParty(user: TestUser, title = "Birthday"): Promise<string> {
  const event = await user.db.from("events").insert({ title, starts_at: "2027-03-05T18:00" }).select("id").single();
  if (event.error) throw event.error;
  return event.data.id;
}

const select = (page: Page, name: string): Locator => page.getByRole("checkbox", { name: `Select ${name}` });
const rowOf = (page: Page, name: string): Locator => page.getByRole("listitem").filter({ has: select(page, name) }).last();
/** The group's row, with the guests under it. */
const groupOf = (page: Page, name: RegExp): Locator =>
  page.getByRole("listitem").filter({ has: page.getByRole("button", { name }) });

test("groups two guests, then adds the whole group to another party", async ({ page, user }) => {
  const contacts = await user.db.from("contacts").insert([{ name: "Ana" }, { name: "Luis" }, { name: "Marta" }]).select("id, name");
  if (contacts.error) throw contacts.error;
  const [first, second] = [await createParty(user), await createParty(user, "Wedding")];
  const guests = contacts.data.map(({ id, name }) => ({ event_id: first, contact_id: id, name }));
  expect((await user.db.from("guests").insert(guests)).error).toBeNull();
  await page.goto(`/events/${first}/guests`);

  await select(page, "Ana").check();
  await select(page, "Luis").check();
  await expect(page.getByText("2 selected")).toBeInViewport();
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await page.getByRole("button", { name: "Group", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Group guests" });
  await expectFitsSmallScreens(page, dialog);
  await dialog.getByLabel("Group name").fill("The Garcías");
  await dialog.getByRole("button", { name: "Save group" }).click();

  await expect(dialog).toBeHidden();
  const group = groupOf(page, /The Garcías.*2 adults/);
  await page.getByRole("button", { name: "Show guests of The Garcías" }).click();
  await expect(group).toContainText("Ana");
  await expect(group).toContainText("Luis");
  await expect(group).not.toContainText("Marta");
  await expect(rowOf(page, "Ana")).not.toContainText("The Garcías");
  await expect(select(page, "Ana")).not.toBeChecked();
  await expect(page.getByText("0 coming, 3 yet to reply")).toBeVisible();

  await page.goto(`/events/${second}/guests`);
  await page.getByLabel("Add guests").fill("ana");
  await expect(page.getByRole("option", { name: /^Ana/ })).toBeVisible();
  await page.getByRole("option", { name: /The Garcías.*2 adults/ }).click();
  await expect(page.getByRole("combobox", { name: "Reply from The Garcías" })).toBeVisible();
  await expect(page.getByRole("button", { name: /The Garcías.*2 adults/ })).toBeVisible();
  await expect(select(page, "The Garcías")).toHaveCount(0);
});

test("groups someone who replied through the open link, and saves them as a contact", async ({ page, user }) => {
  const event_id = await createParty(user);
  const guests = await user.db.from("guests").insert([
    { event_id, name: "Ana", status: "yes" },
    { event_id, name: "Luis", status: "pending" },
  ]);
  expect(guests.error).toBeNull();
  await page.goto(`/events/${event_id}/guests`);

  await select(page, "Ana").check();
  await select(page, "Luis").check();
  await page.getByRole("button", { name: "Group", exact: true }).click();
  await page.getByLabel("Group name").fill("Friends");
  await page.getByRole("button", { name: "Save group" }).click();

  await page.getByRole("button", { name: "Show guests of Friends" }).click();
  await expect(groupOf(page, /Friends.*2 adults/)).toContainText("Ana");
  await expect(page.getByRole("combobox", { name: "Reply from Ana" })).toHaveValue("yes");
  await page.getByRole("link", { name: "Contacts" }).click();
  const group = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Friends" }) });
  await expect(group).toContainText("2 adults: Ana, Luis");
});
