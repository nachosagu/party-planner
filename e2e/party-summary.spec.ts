import type { Page } from "@playwright/test";
import type { Database } from "../src/lib/database.types";
import { expect, expectFitsSmallScreens, test, type TestUser } from "./fixtures";

type EventValues = Partial<Database["public"]["Tables"]["events"]["Insert"]>;

async function createParty(user: TestUser, values: EventValues = {}): Promise<string> {
  const { data, error } = await user.db
    .from("events")
    .insert({ title: "Birthday", starts_at: "2027-03-05T18:00", ...values })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

async function addIdeas(user: TestUser, event_id: string, ideas: ReadonlyArray<{ name: string; price: number | null }>): Promise<void> {
  const { error } = await user.db.from("event_items").insert(ideas.map((idea) => ({ event_id, ...idea })));
  if (error) throw error;
}

const sectionOf = (page: Page, name: "Where" | "Cost" | "Guests") => page.getByRole("region", { name, exact: true });
const partyNav = (page: Page) => page.getByRole("navigation", { name: "Party pages" });

test("sums up the place, the cost against the budget and the guests", async ({ page, user }) => {
  const id = await createParty(user, { budget: 10000, expected_guests: 60, expected_kids: 10 });
  const venue = { p_place_id: crypto.randomUUID(), p_name: "", p_address: "", p_city: "" };
  const placed = await user.db.rpc("set_event_place", { p_event_id: id, p_location: "Calle Mayor 5, Madrid", ...venue });
  expect(placed.error).toBeNull();
  await addIdeas(user, id, [
    { name: "Catering", price: 3000 },
    { name: "Karaoke", price: null },
    { name: "Balloons", price: null },
  ]);
  const guests = await user.db.from("guests").insert([
    { event_id: id, name: "Ana", status: "yes", party_size: 3 },
    { event_id: id, name: "Luis", status: "maybe", party_size: 1 },
    { event_id: id, name: "Marta", status: "pending", party_size: 1 },
  ]);
  expect(guests.error).toBeNull();

  await page.goto(`/events/${id}`);

  await expect(page).toHaveTitle("Summary | Party Planner");
  await expect(page.getByRole("heading", { name: "Birthday", level: 1 })).toBeVisible();
  await expect(sectionOf(page, "Where")).toContainText("Calle Mayor 5, Madrid");
  await expect(sectionOf(page, "Where").getByRole("link", { name: "Open in Google Maps" })).toBeVisible();
  const cost = sectionOf(page, "Cost");
  await expect(cost).toContainText("$3,000.00");
  await expect(cost).toContainText("$10,000.00");
  await expect(cost).toContainText("$7,000.00 left");
  await expect(cost).toContainText("2 without a price");
  await expect(sectionOf(page, "Guests")).toContainText("60 people expected");
  await expect(sectionOf(page, "Guests")).toContainText("50 adults, 10 kids");
  await expect(sectionOf(page, "Guests")).toContainText("3 confirmed");
  await expect(sectionOf(page, "Guests")).toContainText("1 yet to reply");

  // The cards and the steps have their own page.
  await expect(page.getByRole("region", { name: "Your plan" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Steps" })).toHaveCount(0);
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 812 });
    await expectFitsSmallScreens(page, page.getByRole("main"));
  }
});

test("guides a new party from its empty summary", async ({ page, user }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  await page.goto("/events/new");
  await page.getByLabel("Party name").fill("Birthday");
  await page.getByRole("button", { name: "Create party" }).click();

  await expect(sectionOf(page, "Where")).toContainText("No place yet");
  await expect(sectionOf(page, "Cost")).toContainText("No budget set");
  await expect(sectionOf(page, "Cost")).not.toContainText("left");
  await expect(sectionOf(page, "Guests")).toContainText("Number of guests not set");
  await expect(sectionOf(page, "Guests")).toContainText("0 confirmed");
  await expectFitsSmallScreens(page, page.getByRole("main"));

  await sectionOf(page, "Guests").getByRole("link", { name: "See guests" }).click();
  await expect(page).toHaveURL(/\/guests$/);
  await partyNav(page).getByRole("link", { name: "Summary" }).click();
  await sectionOf(page, "Cost").getByRole("link", { name: "See ideas" }).click();
  await expect(page).toHaveURL(/\/ideas$/);
  await partyNav(page).getByRole("link", { name: "Summary" }).click();
  await sectionOf(page, "Where").getByRole("link", { name: "Add ideas" }).click();
  await expect(page).toHaveURL(/\/add$/);
});

test("updates the summary after pricing an idea on the ideas page", async ({ page, user }) => {
  const id = await createParty(user, { budget: 200, step: "deciding" });
  await addIdeas(user, id, [{ name: "Cake", price: null }]);
  await page.goto(`/events/${id}`);
  await expect(sectionOf(page, "Cost")).toContainText("1 without a price");

  await partyNav(page).getByRole("link", { name: "Ideas" }).click();
  await page.getByLabel("Price of Cake").fill("240");
  await page.getByLabel("Price of Cake").blur();
  await expect(page.getByRole("status", { name: "Total" })).toContainText("$40.00 over budget");
  await partyNav(page).getByRole("link", { name: "Summary" }).click();

  await expect(sectionOf(page, "Cost")).toContainText("$240.00");
  await expect(sectionOf(page, "Cost")).toContainText("$40.00 over budget");
  await expect(sectionOf(page, "Cost")).not.toContainText("without a price");
});

test("shows the cards on the ideas page, and comes back to them after adding more", async ({ page, user }) => {
  const id = await createParty(user);
  await addIdeas(user, id, [{ name: "Cake", price: 50 }]);
  const plan = page.getByRole("region", { name: "Your plan" });

  await page.goto(`/events/${id}/ideas`);

  await expect(page).toHaveTitle("Ideas | Party Planner");
  await expect(page.getByRole("heading", { name: "Ideas", level: 1 })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Birthday");
  await expect(partyNav(page).getByRole("link", { name: "Ideas" })).toHaveAttribute("aria-current", "page");
  await expect(plan.getByRole("listitem")).toHaveCount(1);
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await plan.getByRole("link", { name: "Add ideas" }).click();
  await page.getByRole("link", { name: "Done · 1 in your plan" }).click();
  await expect(page).toHaveURL(new RegExp(`/events/${id}/ideas$`));
  await expect(plan).toContainText("Cake");
});

test("does not open the summary or the ideas of someone else's party", async ({ page, user, createUser }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  const id = await createParty(await createUser());

  for (const path of [`/events/${id}`, `/events/${id}/ideas`]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "We couldn’t find that" }), path).toBeVisible();
    await expect(page.getByText("Birthday"), path).toHaveCount(0);
  }
});
