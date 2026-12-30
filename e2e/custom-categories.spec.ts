import type { Locator, Page } from "@playwright/test";
import { expect, expectFitsSmallScreens, test, type TestUser } from "./fixtures";

async function createParty(user: TestUser): Promise<string> {
  const event = await user.db.from("events").insert({ title: "Birthday", starts_at: "2027-03-05T18:00" }).select("id").single();
  expect(event.error).toBeNull();
  return `/events/${event.data?.id}`;
}

const planOf = (page: Page): Locator => page.getByRole("region", { name: "Your plan" });
async function searchFor(page: Page, idea: string): Promise<void> {
  // Types are loaded by the browser, so React is running and won't discard what is typed.
  await expect(page.getByRole("button", { name: "Food", exact: true })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search ideas" }).fill(idea);
}

async function openPlan(page: Page, ideas: number): Promise<void> {
  await page.getByRole("link", { name: `Done · ${ideas} in your plan` }).click();
  await page.waitForURL(/\/events\/[\w-]+$/);
}

/** Types an idea and adds it to a category picked from the list. */
async function addToCategory(page: Page, idea: string, category: string, option: string): Promise<void> {
  await searchFor(page, idea);
  await page.getByRole("button", { name: `Add “${idea}” to another category…` }).click();
  await page.getByRole("combobox", { name: "Category" }).fill(category);
  await page.getByRole("option", { name: option, exact: true }).click();
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await page.getByRole("button", { name: "Add to category" }).click();
  await expect(page.getByText(`Added ${idea}`, { exact: true })).toBeVisible();
}

const proposalIn = (page: Page, category: string): Locator =>
  page
    .getByRole("region", { name: "Proposed types" })
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: category }) });

async function openModeration(
  createUser: () => Promise<TestUser>, makeModerator: (user: TestUser) => Promise<void>, openAs: (user: TestUser) => Promise<Page>,
): Promise<Page> {
  const moderator = await createUser();
  await makeModerator(moderator);
  const page = await openAs(moderator);
  await page.goto("/moderation");
  return page;
}

test("adds a typed idea to a new category, and then to the same one with one tap", async ({
  newTypeName, page, user, createUser, makeModerator, openAs,
}) => {
  const category = newTypeName("Magos");
  const plan = planOf(page);
  const firstParty = await createParty(user);
  await page.goto(`${firstParty}/add`);
  await addToCategory(page, "Card tricks", category, `Propose “${category}”`);
  await expect(page.getByRole("searchbox", { name: "Search ideas" })).toHaveValue("");
  await searchFor(page, "Rabbit show");
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await page.getByRole("button", { name: `Add “Rabbit show” to ${category}` }).click();
  await openPlan(page, 2);
  await expect(plan.getByRole("heading", { name: `${category} · waiting for approval` })).toHaveCount(1);
  await expect(plan.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Add from custom category" })).toHaveCount(0);

  // Another party can already use it.
  await page.goto(`${await createParty(user)}/add`);
  await searchFor(page, "Balloons");
  await page.getByRole("button", { name: `Add “Balloons” to ${category}` }).click();
  await expect(page.getByRole("link", { name: "Done · 1 in your plan" })).toBeVisible();

  const moderation = await openModeration(createUser, makeModerator, openAs);
  const proposal = proposalIn(moderation, category);
  await expect(proposal).toContainText("1 person");
  await expect(proposal).toContainText("3 vendors");
  await proposal.getByLabel("Name in English").fill(`${category} EN`);
  await proposal.getByRole("button", { name: "Approve" }).click();
  await expect(proposal).toHaveCount(0);

  await page.goto(`${firstParty}/add`);
  await addToCategory(page, "Juggler", category, `${category} EN`);
  await openPlan(page, 3);
  await expect(plan.getByRole("heading", { name: `${category} EN`, exact: true })).toBeVisible();
  await expect(plan.getByRole("heading", { name: category })).toHaveCount(1);
  await expect(plan.getByRole("listitem")).toHaveCount(3);
});

test("does not add the same idea twice", async ({ newTypeName, page, user }) => {
  const category = newTypeName("Magos");
  await page.goto(`${await createParty(user)}/add`);
  await addToCategory(page, "Card tricks", category, `Propose “${category}”`);

  await searchFor(page, "card tricks");

  await expect(page.getByText("Already in your plan.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Add “card tricks” to/ })).toHaveCount(0);
});

test("keeps the idea as untyped when its category is rejected", async ({
  newTypeName, page, user, createUser, makeModerator, openAs,
}) => {
  const category = newTypeName("Asdf");
  await page.goto(`${await createParty(user)}/add`);
  await addToCategory(page, "Card tricks", category, `Propose “${category}”`);
  await openPlan(page, 1);
  await expect(planOf(page).getByRole("heading", { name: `${category} · waiting for approval` })).toBeVisible();

  const moderation = await openModeration(createUser, makeModerator, openAs);
  await proposalIn(moderation, category).getByRole("button", { name: "Reject" }).click();
  await expect(proposalIn(moderation, category)).toHaveCount(0);
  await page.reload();

  await expect(planOf(page).getByRole("heading", { name: "Untyped" })).toBeVisible();
  await expect(planOf(page)).toContainText("Card tricks");
  await expect(planOf(page)).not.toContainText(category);
});
