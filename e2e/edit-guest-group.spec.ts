import type { Locator, Page } from "@playwright/test";
import { expect, expectFitsSmallScreens, test, type TestUser } from "./fixtures";

interface Party {
  readonly url: string;
  readonly event_id: string;
  readonly groupId: string;
  /** Contact IDs by name. */
  readonly ids: Readonly<Record<string, string>>;
}

/** A party, and a group with Ana and Luis. Marta is a contact outside the group. */
async function createParty({ db }: TestUser): Promise<Party> {
  const event = await db.from("events").insert({ title: "Birthday", starts_at: "2027-03-05T18:00" }).select("id").single();
  if (event.error) throw event.error;
  const contacts = await db.from("contacts").insert([{ name: "Ana" }, { name: "Luis" }, { name: "Marta" }]).select("id, name");
  if (contacts.error) throw contacts.error;
  const ids = Object.fromEntries(contacts.data.map(({ id, name }) => [name, id]));
  const group = await db.rpc("save_contact_group", {
    p_id: null, p_name: "The Garcías", p_contact_ids: [ids.Ana ?? "", ids.Luis ?? ""], p_new_members: [],
  });
  if (group.error) throw group.error;
  return { url: `/events/${event.data.id}/guests`, event_id: event.data.id, groupId: group.data, ids };
}

const openGroup = (page: Page, name: RegExp): Locator => page.getByRole("button", { name });
const replyFrom = (page: Page, name: string): Locator => page.getByRole("combobox", { name: `Reply from ${name}` });

test("edits the members of a group who were invited one by one", async ({ page, user }) => {
  const { url, event_id, ids } = await createParty(user);
  const guests = ["Ana", "Luis"].map((name) => ({ event_id, name, contact_id: ids[name] ?? "" }));
  expect((await user.db.from("guests").insert(guests)).error).toBeNull();
  await page.goto(url);

  await openGroup(page, /The Garcías.*2 adults/).click();
  const dialog = page.getByRole("dialog", { name: "Edit The Garcías" });
  await dialog.getByLabel("Add people").fill("mar");
  await dialog.getByRole("option", { name: "Marta" }).click();
  await dialog.getByLabel("Add people").fill("Leo");
  await dialog.getByRole("option", { name: "Create new contact “Leo”" }).click();
  await dialog.getByLabel("Adult or kid").selectOption("child");
  await dialog.getByRole("button", { name: "Remove Luis from the group" }).click();
  await expectFitsSmallScreens(page, dialog);
  await dialog.getByRole("button", { name: "Save group" }).click();

  await expect(dialog).toBeHidden();
  await expect(openGroup(page, /The Garcías.*2 adults, 1 kid/)).toBeVisible();
  await page.getByRole("button", { name: "Show guests of The Garcías" }).click();
  await expect(replyFrom(page, "Marta")).toBeVisible();
  await expect(replyFrom(page, "Leo")).toBeVisible();
  await expect(replyFrom(page, "Luis")).toBeVisible();
  await expectFitsSmallScreens(page, page.getByRole("main"));
});

test("edits a group with a shared invitation, and keeps its changes", async ({ page, user }) => {
  const { url, event_id, groupId } = await createParty(user);
  const guest = { event_id, name: "The Garcías", group_id: groupId, party_size: 2 };
  expect((await user.db.from("guests").insert(guest)).error).toBeNull();
  await page.goto(url);

  await openGroup(page, /The Garcías.*2 adults/).click();
  const dialog = page.getByRole("dialog", { name: "Edit The Garcías" });
  await dialog.getByLabel("Group name").fill("García family");
  await dialog.getByRole("button", { name: "Remove Luis from the group" }).click();
  await dialog.getByRole("button", { name: "Save group" }).click();

  await expect(dialog).toBeHidden();
  await expect(openGroup(page, /García family.*1 adult/)).toBeVisible();
  await page.reload();
  await expect(replyFrom(page, "García family")).toBeVisible();
  await expect(page.getByText("party of")).toHaveCount(0);
});

test("starts with a group folded, with a summary of its replies", async ({ page, user }) => {
  const { url, event_id, ids } = await createParty(user);
  const guests = ["Ana", "Luis"].map((name) => ({ event_id, name, contact_id: ids[name] ?? "" }));
  expect((await user.db.from("guests").insert(guests)).error).toBeNull();
  await page.goto(url);
  const row = openGroup(page, /The Garcías.*2 adults/);
  const show = page.getByRole("button", { name: "Show guests of The Garcías" });

  await expect(row).toContainText("0 coming, 2 yet to reply");
  await expect(replyFrom(page, "Ana")).toBeHidden();
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await show.click();
  await replyFrom(page, "Ana").selectOption("yes");

  await expect(row).toContainText("1 coming, 1 yet to reply");
  await expect(replyFrom(page, "Ana")).toBeVisible();
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await page.reload();
  await expect(show).toBeVisible();
  await expect(replyFrom(page, "Ana")).toBeHidden();
});
