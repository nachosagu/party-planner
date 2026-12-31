import type { Locator, Page } from "@playwright/test";
import type { PartyStep } from "../src/lib/database.types";
import { expect, expectFitsSmallScreens, test, type TestUser } from "./fixtures";

interface Venue {
  readonly id: string;
  readonly name: string;
}

/** A venue no other test uses, because everyone shares the same vendors. */
function newVenue(prefix = "Retiro Hall"): Venue {
  const id = crypto.randomUUID().slice(0, 8);
  return { id: `venue-${id}`, name: `${prefix} ${id}` };
}

const ADDRESS = { id: "street-1", text: "Calle Mayor 5, Madrid", main: "Calle Mayor 5", secondary: "Madrid", named: false };

/** Google suggests these venues and a plain address, whatever is typed. */
async function mockPlaces(page: Page, venues: ReadonlyArray<Venue>): Promise<void> {
  const suggestions = venues.map(({ id, name }) => ({ id, text: `${name}, Madrid`, main: name, secondary: "Madrid", named: true }));
  await page.route("**/api/places?*", async (route) => {
    const id = new URL(route.request().url()).searchParams.get("id");
    const found = { address: id === ADDRESS.id ? "Calle Mayor 5, 28013 Madrid" : "Plaza 7, Madrid", city: "Madrid" };
    await route.fulfill({ json: id ? found : { suggestions: [...suggestions, ADDRESS] } });
  });
}

async function createParty(user: TestUser, step: PartyStep, venue?: Venue): Promise<string> {
  const { data, error } = await user.db
    .from("events")
    .insert({ title: "Birthday", starts_at: "2027-03-05T18:00", step, budget: 500 })
    .select("id")
    .single();
  expect(error).toBeNull();
  const id = data?.id ?? "";
  if (venue) {
    const saved = await user.db.rpc("set_event_place", {
      p_event_id: id,
      p_location: `${venue.name}, Plaza 7, Madrid`,
      p_place_id: venue.id,
      p_name: venue.name,
      p_address: "Plaza 7, Madrid",
      p_city: "Madrid",
    });
    expect(saved.error).toBeNull();
  }
  return `/events/${id}`;
}

async function searchPlaces(page: Page, party: string): Promise<void> {
  await page.goto(`${party}/add`);
  // The browser loads the categories, so once they show, the page reacts to clicks.
  await expect(page.getByRole("button", { name: "Food", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Places", exact: true }).click();
  await page.getByRole("combobox", { name: "Place" }).fill("Madrid");
}

/** Does something that saves the page, and waits until it is saved. */
async function saving(page: Page, act: () => Promise<void>): Promise<void> {
  const saved = page.waitForResponse((response) => response.request().method() === "POST" && response.ok());
  await act();
  await saved;
}

const planOf = (page: Page) => page.getByRole("region", { name: "Your plan" });

test("adds the chosen venue to the plan, where its items say what it charges", async ({ page, user }) => {
  const venue = newVenue();
  await mockPlaces(page, [venue]);
  const party = await createParty(user, "ideas");
  await searchPlaces(page, party);
  await page.getByRole("option", { name: venue.name }).click();
  await expect(page.getByRole("combobox", { name: "Place" })).toHaveValue(`${venue.name}, Plaza 7, Madrid`);
  await expect(page.getByLabel(/Rent price/)).toHaveCount(0);
  await page.getByRole("button", { name: "Set place" }).click();
  await page.getByRole("link", { name: "Done · 1 in your plan" }).click();

  const card = planOf(page).getByRole("listitem").filter({ has: page.getByRole("heading", { name: venue.name, exact: true }) });
  await expect(card.getByText("Place", { exact: true })).toBeVisible();
  await expect(card.getByRole("link", { name: "Open in Google Maps" })).toBeVisible();
  await expectFitsSmallScreens(page, planOf(page));
  const modal = await openVenue(page, venue);
  await expect(modal.getByLabel(`Price of ${venue.name}`)).toHaveValue("");

  await saving(page, async () => {
    await modal.getByLabel(`Price of ${venue.name}`).fill("300");
    await modal.getByLabel(`Price of ${venue.name}`).blur();
  });
  await modal.getByRole("button", { name: "Done" }).click();
  await expect(card.getByLabel(`Total for ${venue.name}`)).toHaveText("$300.00");
  await page.getByRole("button", { name: "Decide what to keep" }).click();
  await expect(page.getByRole("status", { name: "Total", exact: true })).toContainText("$200.00 left");
  await expect(page.getByLabel(`Price of ${venue.name}`)).toHaveValue("300");

  // Once there are items, they say the price.
  await page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: "Ideas" }).click();
  await openVenue(page, venue);
  for (const [description, price] of [["Rent", "250"], ["Cleaning", "150"]] as const) {
    await modal.getByRole("button", { name: "Add item" }).click();
    await modal.getByLabel("Description").fill(description);
    await modal.getByLabel("Price of each one (MXN)").fill(price);
    await modal.getByRole("button", { name: "Save item" }).click();
    await expect(modal.getByRole("listitem").filter({ hasText: description })).toBeVisible();
  }
  await expect(modal.getByLabel(`Price of ${venue.name}`)).toHaveCount(0);
  await modal.getByRole("button", { name: "Done" }).click();
  await expect(card.getByLabel(`Total for ${venue.name}`)).toHaveText("$400.00");
  await expectFitsSmallScreens(page, planOf(page));
  await page.getByRole("button", { name: "Decide what to keep" }).click();
  await expect(page.getByRole("status", { name: "Total", exact: true })).toContainText("$100.00 left");
});

test("offers the venue's vendor to other people", async ({ page, user, createUser, openAs }) => {
  const venue = newVenue();
  await createParty(user, "ideas", venue);
  const other = await createUser();
  const party = await createParty(other, "ideas");
  const theirs = await openAs(other);
  await theirs.context().addCookies([{ name: "language", value: "en", url: "http://localhost:3200" }]);
  await theirs.goto(`${party}/add`);

  await theirs.getByRole("searchbox", { name: "Search ideas" }).fill(venue.name);
  await theirs.getByRole("button", { name: `Add ${venue.name}`, exact: true }).click();

  await expect(theirs.getByText(`Added ${venue.name}`, { exact: true })).toBeVisible();
  await expect(page).toHaveURL("about:blank");
});

test("books the venue and pays it like any other vendor", async ({ page, user }) => {
  const venue = newVenue();
  await page.goto(`${await createParty(user, "planning", venue)}/ideas`);
  const vendors = page.getByRole("region", { name: "Vendors" });

  await expect(vendors).toContainText("0 of 1 booked");
  await vendors.getByLabel(`Status of ${venue.name}`).selectOption("Booked");

  await expect(vendors).toContainText("1 of 1 booked");
  const payments = page.getByRole("group", { name: `Payments for ${venue.name}` });
  await payments.getByText("Payments", { exact: true }).click();
  await payments.getByRole("button", { name: "Add payment" }).click();
  await payments.getByLabel("Amount (MXN)").fill("100");
  await payments.getByRole("button", { name: "Save payment" }).click();
  await expect(payments.getByRole("listitem")).toContainText("$100.00");

  // It can still leave the plan, but what was paid is not forgotten.
  await page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: "Ideas" }).click();
  let question = "";
  page.once("dialog", async (dialog) => {
    question = dialog.message();
    await dialog.accept();
  });
  await openVenue(page, venue);
  await planOf(page).getByRole("button", { name: `Remove ${venue.name}` }).click();
  await expect(planOf(page)).toContainText("Has payments");
  expect(question).toContain("It will stay as cancelled, and what you already paid as lost.");
  await page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: "Plan" }).click();
  await expect(page.getByRole("region", { name: "Lost payments" })).toContainText(venue.name);
});

test("saves only the address when the place is not a venue", async ({ page, user }) => {
  await mockPlaces(page, [newVenue()]);
  const party = await createParty(user, "ideas");
  await searchPlaces(page, party);

  await page.getByRole("option", { name: /Calle Mayor 5/ }).click();
  await expect(page.getByRole("combobox", { name: "Place" })).toHaveValue("Calle Mayor 5, 28013 Madrid");
  await page.getByRole("button", { name: "Set place" }).click();
  await expect(page.getByText("Calle Mayor 5, 28013 Madrid")).toBeVisible();
  await page.goto(party);

  await expect(page.getByText("Calle Mayor 5, 28013 Madrid")).toBeVisible();
  await page.goto(`${party}/ideas`);
  await expect(planOf(page)).toContainText("Nothing here yet");
});

test("asks before changing a venue that has a price", async ({ page, user }) => {
  const [first, second] = [newVenue(), newVenue("Sol Club")];
  await mockPlaces(page, [second]);
  const party = await createParty(user, "deciding", first);
  const id = party.split("/").at(-1) ?? "";
  expect((await user.db.from("event_items").update({ price: 300 }).eq("event_id", id)).error).toBeNull();
  await page.goto(party);
  await page.getByText("Edit party").click();
  await page.getByRole("combobox", { name: "Place" }).fill("Sol");
  await page.getByRole("option", { name: second.name }).click();
  await expect(page.getByRole("combobox", { name: "Place" })).toHaveValue(`${second.name}, Plaza 7, Madrid`);

  let question = "";
  page.once("dialog", async (dialog) => {
    question = dialog.message();
    await dialog.accept();
  });
  await page.getByRole("button", { name: "Save changes" }).click();

  await expect(page.getByRole("region", { name: "Where" })).toContainText(second.name);
  await page.goto(`${party}/ideas`);
  await expect(page.getByLabel(`Price of ${second.name}`)).toHaveValue("");
  expect(question).toBe(`Change the place? ${first.name} will leave your plan, with its price and items.`);
  await expect(page.getByLabel(`Price of ${first.name}`)).toHaveCount(0);
  await expectFitsSmallScreens(page, page.getByRole("main"));
});

test("keeps the venue and its price when only other details change", async ({ page, user }) => {
  const venue = newVenue();
  const party = await createParty(user, "deciding", venue);
  const id = party.split("/").at(-1) ?? "";
  expect((await user.db.from("event_items").update({ price: 300 }).eq("event_id", id)).error).toBeNull();
  await page.goto(party);

  await page.getByText("Edit party").click();
  await page.getByLabel("Party name").fill("Big birthday");
  await page.getByRole("button", { name: "Save changes" }).click();

  await expect(page.getByRole("heading", { name: "Big birthday" })).toBeVisible();
  await page.goto(`${party}/ideas`);
  await expect(page.getByLabel(`Price of ${venue.name}`)).toHaveValue("300");
});

test("removes the venue from the plan, and lets the user look for another", async ({ page, user }) => {
  const venue = newVenue();
  await mockPlaces(page, [venue]);
  const party = await createParty(user, "ideas", venue);
  await page.goto(`${party}/ideas`);

  await openVenue(page, venue);
  await planOf(page).getByRole("button", { name: `Remove ${venue.name}` }).click();

  await expect(planOf(page)).toContainText("Nothing here yet");
  await expect(page.getByText(venue.name)).toHaveCount(0);
  await searchPlaces(page, party);
  await expect(page.getByRole("option", { name: venue.name })).toBeVisible();
});

/** Opens the modal of the venue's card. */
async function openVenue(page: Page, { name }: Venue): Promise<Locator> {
  await planOf(page).getByRole("button", { name: `Edit items for ${name}` }).click();
  return page.getByRole("dialog", { name: `Items for ${name}` });
}
