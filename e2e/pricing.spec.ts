import { createVendor, expect, expectFitsSmallScreens, setExpectedGuests, test } from "./fixtures";

test("adds things a vendor sells per item, per person and by group size", async ({ page, user }) => {
  const vendor = await createVendor(user);
  const main = page.getByRole("main");
  await page.goto(`/vendors/${vendor.id}`);

  const start = async (offer: string, kind: string): Promise<void> => {
    await main.getByRole("button", { name: "Add something they offer" }).click();
    await main.getByLabel("What do they offer?").fill(offer);
    await main.getByRole("combobox", { name: "Type", exact: true }).fill("food");
    await main.getByRole("option", { name: "Food", exact: true }).click();
    await main.getByRole("radio", { name: kind }).check();
  };
  const offer = (name: string) => main.getByRole("listitem").filter({ hasText: name });

  await start("Cake", "Per item");
  await main.getByLabel("Price of each one (optional)").fill("30");
  await main.getByRole("button", { name: "Add offer" }).click();
  await expect(offer("Cake")).toContainText("$30.00 each");

  await start("Menu", "Per person");
  await main.getByLabel("Price per person (optional)").fill("12");
  await main.getByRole("button", { name: "Add offer" }).click();
  await expect(offer("Menu")).toContainText("$12.00 per person");

  // The second group shares its limit with the first, as people say it.
  await start("Buffet", "By group size");
  const first = main.getByRole("group", { name: "Group size 1" });
  await first.getByLabel("From (people)").fill("25");
  await first.getByLabel("To (people)").fill("50");
  await first.getByLabel("Price for the group").fill("400");
  await main.getByRole("button", { name: "Add group size" }).click();
  const second = main.getByRole("group", { name: "Group size 2" });
  await second.getByLabel("From (people)").fill("40");
  await second.getByLabel("To (people)").fill("100");
  await second.getByLabel("Price for the group").fill("700");
  await expectFitsSmallScreens(page, main);
  await main.getByRole("button", { name: "Add offer" }).click();
  await expect(main.getByRole("alert")).toContainText("Check the prices.");
  await second.getByLabel("From (people)").fill("50");
  await main.getByRole("button", { name: "Add offer" }).click();
  await expect(offer("Buffet")).toContainText("25–50 people: $400.00");
  await expect(offer("Buffet")).toContainText("51–100 people: $700.00");

  // Whoever added it can correct the price.
  await main.getByRole("button", { name: "Edit price of Menu" }).click();
  await main.getByLabel("Price per person (optional)").fill("15");
  await main.getByRole("button", { name: "Save price" }).click();
  await expect(offer("Menu")).toContainText("$15.00 per person");
  await expectFitsSmallScreens(page, main);
});

test("only offers to edit a price to whoever can", async ({ page, user, createUser }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  const vendor = await createVendor(await createUser(), { pricing: { kind: "person", price: 12 } });

  await page.goto(`/vendors/${vendor.id}`);

  await expect(page.getByRole("main")).toContainText("$12.00 per person");
  await expect(page.getByRole("button", { name: "Edit price of Pizza" })).toHaveCount(0);
});

test("adds up what everything costs for the people expected", async ({ page, user }) => {
  const menu = await createVendor(user, { offer: "Menu", pricing: { kind: "person", price: 12 } });
  const cake = await createVendor(user, { offer: "Cake", pricing: { kind: "item", price: 30 } });
  const buffet = await createVendor(user, {
    offer: "Buffet",
    pricing: { kind: "range", ranges: [{ from: 25, to: 50, price: 400 }, { from: 51, to: 100, price: 700 }] },
  });
  const event = await user.db
    .from("events")
    .insert({ title: "Birthday", starts_at: "2027-03-05T18:00", step: "deciding", budget: 2000 })
    .select("id")
    .single();
  expect(event.error).toBeNull();
  const main = page.getByRole("main");
  await page.goto(`/events/${event.data?.id}/add`);
  for (const [offer, vendor] of [["Menu", menu], ["Cake", cake], ["Buffet", buffet]] as const) {
    await page.getByRole("searchbox", { name: "Search ideas" }).fill(vendor.name);
    await page.getByRole("button", { name: `Add ${offer} from ${vendor.name}` }).click();
    await expect(page.getByText(`Added ${offer} from ${vendor.name}`)).toBeVisible();
  }
  await page.goto(`/events/${event.data?.id}/ideas`);
  const total = page.getByRole("status", { name: "Total", exact: true });
  const item = (name: string) => main.getByRole("listitem").filter({ hasText: name });

  // Until the number of people is known, only the cake has a cost.
  await expect(total).toContainText("Estimated total $30.00");
  await expect(total).toContainText("2 without a price");
  await item(menu.name).getByRole("link", { name: "Enter how many people you expect to see its cost." }).click();
  await expect(page.getByRole("heading", { name: "Guests", level: 1 })).toBeVisible();
  await setExpectedGuests(page, { adults: 50 });
  await expect(total).toContainText("Estimated total $1,030.00");
  await expect(total).toContainText("$970.00 left");
  await expect(item(menu.name)).toContainText("$12.00 × 50 people = $600.00");
  await expect(item(buffet.name)).toContainText("$400.00 for 50 people");
  await expectFitsSmallScreens(page, main);

  await setExpectedGuests(page, { adults: 51 });
  await expect(item(buffet.name)).toContainText("$700.00 for 51 people");
  await expect(total).toContainText("Estimated total $1,342.00");
  await page.getByLabel(`Quantity of Cake from ${cake.name}`).fill("2");
  await page.getByLabel(`Quantity of Cake from ${cake.name}`).blur();
  await expect(total).toContainText("Estimated total $1,372.00");

  // An agreed price wins, and clearing it brings the calculated one back.
  const agreed = page.getByLabel(`Price of Menu from ${menu.name}`);
  await agreed.fill("500");
  await agreed.blur();
  await expect(total).toContainText("Estimated total $1,260.00");
  await agreed.fill("");
  await agreed.blur();
  await expect(total).toContainText("Estimated total $1,372.00");

  await setExpectedGuests(page, { adults: 120 });
  await expect(item(buffet.name)).toContainText("No price for 120 people");
  await expect(total).toContainText("1 without a price");

  await page.getByRole("button", { name: "Start planning" }).click();
  // 12 × 120, and two cakes.
  await expect(main.getByText("$1,500.00")).toBeVisible();
  await page.getByRole("navigation", { name: "Party pages" }).getByRole("link", { name: "Guests" }).click();
  await expect(page.getByText("120 people expected · 0 confirmed")).toBeVisible();
});

test("does not add up a vendor in another currency", async ({ page, user }) => {
  const vendor = await createVendor(user, { currency: "EUR", pricing: { kind: "item", price: 30 } });
  const event = await user.db
    .from("events")
    .insert({ title: "Birthday", starts_at: "2027-03-05T18:00", step: "deciding" })
    .select("id")
    .single();
  await page.goto(`/events/${event.data?.id}/add`);
  await page.getByRole("searchbox", { name: "Search ideas" }).fill(vendor.name);
  await page.getByRole("button", { name: `Add Pizza from ${vendor.name}` }).click();
  await expect(page.getByText(`Added Pizza from ${vendor.name}`)).toBeVisible();

  await page.goto(`/events/${event.data?.id}/ideas`);

  const total = page.getByRole("status", { name: "Total", exact: true });
  await expect(total).toContainText("1 without a price");
  await expect(page.getByRole("main")).toContainText("€30.00 each");
  await expect(page.getByRole("main")).toContainText("Type the price in MXN to count it.");
});
