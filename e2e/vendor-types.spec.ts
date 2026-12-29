import type { Locator, Page } from "@playwright/test";
import { expect, expectFitsSmallScreens, test, type TestUser } from "./fixtures";

/** Adds a vendor in the browser, proposing a type, and returns its name and page. */
async function addVendorProposing(page: Page, typeName: string): Promise<{ readonly name: string; readonly url: string }> {
  const name = `Luigi ${crypto.randomUUID().slice(0, 8)}`;
  await page.goto("/vendors/new");
  await page.getByLabel("Vendor name").fill(name);
  await page.getByLabel("City").fill("Madrid");
  await page.getByLabel("What do they offer?").fill("Photo album");
  await page.getByRole("combobox", { name: "Type", exact: true }).fill(typeName);
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await page.getByRole("option", { name: `Propose “${typeName}”` }).click();
  await page.getByRole("button", { name: "Add vendor" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  return { name, url: page.url() };
}

const proposalIn = (page: Page, list: string, typeName: string): Locator =>
  page.getByRole("region", { name: list }).getByRole("listitem").filter({ has: page.getByRole("heading", { name: typeName }) });

async function createParty(user: TestUser): Promise<string> {
  const event = await user.db.from("events").insert({ title: "Birthday", starts_at: "2027-03-05T18:00" }).select("id").single();
  expect(event.error).toBeNull();
  return `/events/${event.data?.id}`;
}

test("keeps a proposed type private until a moderator approves it in both languages", async ({
  page, user, createUser, makeModerator, newTypeName, openAs,
}) => {
  const proposed = newTypeName();
  const [spanish, english] = [proposed, proposed.replace("Fotógrafo", "Photographer")];
  const main = page.getByRole("main");
  const vendor = await addVendorProposing(page, proposed);

  // Untyped for everyone, and only its creator sees what was proposed.
  await expect(main).toContainText("Untyped");
  await expect(main).toContainText(`Proposed type: ${proposed}, waiting for approval`);
  await expectFitsSmallScreens(page, main);
  const stranger = await openAs(await createUser());
  await stranger.goto(vendor.url);
  await expect(stranger.getByRole("main")).toContainText("Untyped");
  await expect(stranger.getByRole("main")).not.toContainText(proposed);

  // It can already be part of a party.
  const party = await createParty(user);
  await page.goto(`${party}/add`);
  await page.getByRole("searchbox", { name: "Search ideas" }).fill(vendor.name);
  await page.getByRole("button", { name: `Add Photo album from ${vendor.name}` }).click();
  await page.getByRole("link", { name: "Done · 1 in your plan" }).click();
  const plan = page.getByRole("region", { name: "Your plan" });
  await expect(plan.getByRole("heading", { name: "Untyped" })).toBeVisible();

  // A moderator approves it, which needs both names.
  const moderator = await createUser();
  await makeModerator(moderator);
  const moderation = await openAs(moderator);
  await moderation.goto("/moderation");
  const proposal = proposalIn(moderation, "Proposed types", proposed);
  await expect(proposal).toContainText("1 person");
  await expect(proposal).toContainText("1 vendor");
  await expectFitsSmallScreens(moderation, moderation.getByRole("main"));
  await proposal.getByLabel("Name in Spanish").fill(spanish);
  await proposal.getByRole("button", { name: "Approve" }).click();
  await expect(proposal.getByLabel("Name in English")).toBeFocused();
  await proposal.getByLabel("Name in English").fill(english);
  await proposal.getByRole("button", { name: "Approve" }).click();
  await expect(proposal).toHaveCount(0);
  await expect(moderation.getByRole("region", { name: "Approved types" })).toContainText(english);

  // The party, the vendor and the search all get the type, in the reader's language.
  await page.reload();
  await expect(plan.getByRole("heading", { name: english })).toBeVisible();
  await page.goto(`${await createParty(user)}/add`);
  await page.getByRole("searchbox", { name: "Search ideas" }).fill(english);
  await expect(page.getByRole("list", { name: "Ideas" })).toContainText(vendor.name);
  await page.goto(vendor.url);
  await expect(main).toContainText(english);
  await expect(main).not.toContainText("waiting for approval");
  await page.getByRole("button", { name: "Español" }).click();
  await expect(page.getByRole("main")).toContainText(spanish);
});

test("suggests an approved type to the next person", async ({ page, user, createUser, makeModerator, newTypeName, openAs }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  const proposed = newTypeName();
  await addVendorProposing(page, proposed);
  const moderator = await createUser();
  await makeModerator(moderator);
  const moderation = await openAs(moderator);
  await moderation.goto("/moderation");
  const proposal = proposalIn(moderation, "Proposed types", proposed);
  await proposal.getByLabel("Name in Spanish").fill(proposed);
  await proposal.getByLabel("Name in English").fill(`${proposed} EN`);
  await proposal.getByRole("button", { name: "Approve" }).click();
  await expect(proposal).toHaveCount(0);

  const next = await openAs(await createUser());
  await next.goto("/vendors/new");
  await next.getByRole("combobox", { name: "Type", exact: true }).fill(proposed.replace("ó", "o").toUpperCase());

  await expect(next.getByRole("option")).toContainText([`${proposed} EN`]);
  await expect(next.getByRole("option", { name: /^Propose/ })).toHaveCount(0);
});

test("merges a proposal into a type that already exists", async ({ page, user, createUser, makeModerator, newTypeName, openAs }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  const proposed = newTypeName("Comidas");
  const vendor = await addVendorProposing(page, proposed);
  const moderator = await createUser();
  await makeModerator(moderator);
  const moderation = await openAs(moderator);
  await moderation.goto("/moderation");
  const proposal = proposalIn(moderation, "Proposed types", proposed);

  await proposal.getByRole("combobox", { name: "Same as" }).selectOption({ label: "Food" });
  await proposal.getByRole("button", { name: "Merge" }).click();

  await expect(proposal).toHaveCount(0);
  await page.goto(vendor.url);
  await expect(page.getByRole("main")).toContainText("Food");
  await expect(page.getByRole("main")).not.toContainText("Untyped");
});

test("leaves the vendor untyped when a proposal is rejected", async ({ page, user, createUser, makeModerator, newTypeName, openAs }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  const proposed = newTypeName("Asdf");
  const vendor = await addVendorProposing(page, proposed);
  const moderator = await createUser();
  await makeModerator(moderator);
  const moderation = await openAs(moderator);
  await moderation.goto("/moderation");

  await proposalIn(moderation, "Proposed types", proposed).getByRole("button", { name: "Reject" }).click();

  await expect(proposalIn(moderation, "Proposed types", proposed)).toHaveCount(0);
  await expect(moderation.getByRole("region", { name: "Rejected types" })).toContainText(proposed);
  await page.goto(vendor.url);
  await expect(page.getByRole("main")).toContainText("Untyped");
  await expect(page.getByRole("main")).not.toContainText("waiting for approval");
});

test("shows the moderation page only to moderators", async ({ page, user, makeModerator }) => {
  await page.goto("/moderation");
  await expect(page.getByRole("heading", { name: "We couldn’t find that" })).toBeVisible();

  await makeModerator(user);
  await page.reload();

  await expect(page.getByRole("heading", { name: "Moderation" })).toBeVisible();
});
