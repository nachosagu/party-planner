import type { Page } from "@playwright/test";
import type { PartyStep } from "../src/lib/database.types";
import { createVendor, expect, expectFitsSmallScreens, test, type TestUser } from "./fixtures";

async function createParty(user: TestUser, step: PartyStep = "ideas"): Promise<string> {
  const event = await user.db.from("events").insert({ title: "Birthday", starts_at: "2027-03-05T18:00", step }).select("id").single();
  expect(event.error).toBeNull();
  return `/events/${event.data?.id}`;
}

const openIdeas = async (page: Page): Promise<void> => {
  await page.getByRole("link", { name: "Add ideas" }).click();
  await expect(page.getByRole("heading", { name: "What will your party have?" })).toBeVisible();
};

test("starts a new party as a blank page and fills it from the ideas page", async ({ page, user }) => {
  const vendor = await createVendor(user);
  await page.goto("/events/new");
  await page.getByLabel("Party name").fill("Birthday");
  await page.getByRole("button", { name: "Create party" }).click();

  const plan = page.getByRole("region", { name: "Your plan" });
  const search = page.getByRole("searchbox", { name: "Search ideas" });
  await page.getByRole("navigation", { name: "Party pages" }).getByRole("link", { name: "Ideas" }).click();
  await expect(plan).toContainText("Nothing here yet");
  await expect(search).toHaveCount(0);
  await expect(page.getByLabel("Guest name")).toBeHidden();
  await expectFitsSmallScreens(page, plan);

  await openIdeas(page);
  await expect(page).toHaveURL(/\/events\/[\w-]+\/add$/);
  await search.fill(`pizza ${vendor.name}`);
  await page.getByRole("button", { name: `Add Pizza from ${vendor.name}` }).click();
  await expect(page.getByText(`Added Pizza from ${vendor.name}`, { exact: true })).toBeVisible();
  await search.fill("Grandma’s paella");
  await page.getByRole("button", { name: "Add “Grandma’s paella” to Food" }).click();
  await expect(search).toHaveValue("");
  await page.getByRole("button", { name: "Entertainment", exact: true }).click();
  await search.fill("Karaoke");
  await page.getByRole("button", { name: "Add “Karaoke” to Entertainment" }).click();
  await expect(page.getByRole("link", { name: "Done · 3 in your plan" })).toBeVisible();
  await expectFitsSmallScreens(page, page.getByRole("main"));

  await page.getByRole("link", { name: "Done · 3 in your plan" }).click();
  await expect(plan.getByRole("listitem")).toHaveCount(3);
  await expect(plan).toContainText("Grandma’s paella");
  await expectFitsSmallScreens(page, plan);
  await plan.getByRole("button", { name: `Edit items for Pizza from ${vendor.name}` }).click();
  await plan.getByRole("button", { name: `Remove Pizza from ${vendor.name}` }).click();
  await expect(plan.getByRole("listitem")).toHaveCount(2);

  await openIdeas(page);
  await expect(page.getByRole("link", { name: "Done · 2 in your plan" })).toBeVisible();
  await search.fill(vendor.name);
  await expect(page.getByRole("button", { name: `Add Pizza from ${vendor.name}` })).toBeVisible();
});

test("searches for a place until the party has one", async ({ page, user }) => {
  await page.route("**/api/places?*", async (route) => {
    const isDetails = new URL(route.request().url()).searchParams.has("id");
    await route.fulfill({
      json: isDetails
        ? { address: "Plaza 7, Madrid" }
        : { suggestions: [{ id: "place-1", text: "Retiro Park, Madrid", main: "Retiro Park", secondary: "Madrid", named: true }] },
    });
  });
  await page.goto(await createParty(user));
  await openIdeas(page);

  await page.getByRole("searchbox", { name: "Search ideas" }).fill("Retiro");
  await page.getByRole("button", { name: "Search places for “Retiro”" }).click();
  await page.getByRole("option", { name: /Retiro Park/ }).click();
  await expect(page.getByRole("combobox", { name: "Place" })).toHaveValue("Retiro Park, Plaza 7, Madrid");
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await page.getByRole("button", { name: "Set place" }).click();

  await expect(page.getByText("Retiro Park, Plaza 7, Madrid")).toBeVisible();
  await expect(page.getByRole("button", { name: "Places", exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Birthday" }).click();
  const plan = page.getByRole("region", { name: "Your plan" });
  await expect(plan.getByRole("link", { name: "Open in Google Maps" })).toBeVisible();
  await page.getByRole("navigation", { name: "Party pages" }).getByRole("link", { name: "Summary" }).click();
  // Editing something else later must not erase the place.
  await page.getByText("Edit party").click();
  await expect(page.getByRole("combobox", { name: "Place" })).toHaveValue("Retiro Park, Plaza 7, Madrid");
});

test("does not open the ideas page of someone else's party", async ({ page, user, createUser }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  const party = await createParty(await createUser());

  await page.goto(`${party}/add`);

  await expect(page.getByRole("heading", { name: "We couldn’t find that" })).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveCount(0);
});

test("keeps empty lists folded and shows a list once it has something", async ({ page, user }) => {
  await page.goto(`${await createParty(user, "planning")}/ideas`);

  await expect(page.getByRole("heading", { name: "Shopping" })).toBeVisible();
  await expect(page.getByLabel("Item to buy")).toBeHidden();
  await page.getByRole("heading", { name: "Shopping" }).click();
  await page.getByLabel("Item to buy").fill("Candles");
  await page.getByLabel("Item to buy").press("Enter");
  await expect(page.getByRole("checkbox", { name: "Candles" })).toBeVisible();
  await page.reload();

  await expect(page.getByRole("checkbox", { name: "Candles" })).toBeVisible();
  await expect(page.getByLabel("Task", { exact: true })).toBeHidden();
});

test("lays out the plan in more columns as the screen gets wider", async ({ page, user }) => {
  const path = await createParty(user);
  const names = ["Balloons", "Cake", "Karaoke", "Piñata"];
  const added = await user.db
    .from("event_items")
    .insert(names.map((name) => ({ event_id: path.replace("/events/", ""), name })));
  expect(added.error).toBeNull();
  const plan = page.getByRole("region", { name: "Your plan" });
  const cards = plan.getByRole("listitem");
  const cardsInFirstRow = async (): Promise<number> => {
    const tops = await cards.evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top)));
    return tops.filter((top) => top === tops[0]).length;
  };

  await page.goto(`${path}/ideas`);
  await expect(cards).toHaveCount(names.length);

  for (const { width, columns } of [
    { width: 375, columns: 1 },
    { width: 768, columns: 2 },
    { width: 1024, columns: 3 },
    { width: 1280, columns: 3 },
  ]) {
    await page.setViewportSize({ width, height: 812 });
    await expect.poll(cardsInFirstRow, { message: `cards in the first row at ${width}px` }).toBe(columns);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
