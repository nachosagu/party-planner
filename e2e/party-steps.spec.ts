import { expect, expectFitsSmallScreens, test } from "./fixtures";

test("goes from ideas to a plan that fits the budget to booking a vendor", async ({ page, user }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  await page.goto("/events/new");
  await expect(page.getByLabel("Budget")).toHaveCount(0);
  await page.getByLabel("Party name").fill("Birthday");
  await page.getByRole("button", { name: "Create party" }).click();

  // Step 1: only ideas.
  await page.getByRole("navigation", { name: "Party pages" }).getByRole("link", { name: "Ideas" }).click();
  const main = page.getByRole("main");
  const steps = page.getByRole("navigation", { name: "Steps" });
  await expect(steps.getByRole("button", { name: "Ideas" })).toHaveAttribute("aria-current", "step");
  for (const name of ["Guests", "To do", "Shopping", "Budget"]) {
    await expect(page.getByRole("heading", { name })).toHaveCount(0);
  }
  await expect(page.getByRole("button", { name: "Decide what to keep" })).toHaveCount(0);
  await page.getByRole("link", { name: "Add ideas" }).click();
  const search = page.getByRole("searchbox", { name: "Search ideas" });
  await search.fill("Pizza");
  await page.getByRole("button", { name: "Add “Pizza” to Food" }).click();
  await expect(search).toHaveValue("");
  await search.fill("Karaoke");
  await page.getByRole("button", { name: "Add “Karaoke” to Entertainment" }).click();
  await page.getByRole("link", { name: "Done · 2 in your plan" }).click();
  await page.getByRole("button", { name: "Decide what to keep" }).click();

  // Step 2: prices against the budget.
  await expect(steps.getByRole("button", { name: "Decide" })).toHaveAttribute("aria-current", "step");
  await expect(page.getByRole("heading", { name: "Guests" })).toHaveCount(0);
  const total = page.getByRole("status", { name: "Total" });
  await page.getByLabel("Your budget").fill("200");
  await page.getByLabel("Your budget").blur();
  await expect(total).toContainText("$200.00 left");
  await expect(total).toContainText("2 without a price");
  await page.getByLabel("Price of Pizza").fill("150");
  await page.getByLabel("Price of Karaoke").fill("90");
  await page.getByLabel("Price of Karaoke").blur();
  await expect(total).toContainText("$40.00 over budget");
  await expectFitsSmallScreens(page, main);
  await page.getByRole("checkbox", { name: "Keep Karaoke" }).uncheck();
  await expect(total).toContainText("$50.00 left");
  await page.getByRole("button", { name: "Start planning" }).click();

  // Step 3: vendors, and the rest of the planning.
  const vendors = page.getByRole("region", { name: "Vendors" });
  await expect(vendors).toContainText("0 of 1 booked");
  await expect(vendors).not.toContainText("Karaoke");
  await expect(page.getByRole("heading", { name: "To do" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Guests" })).toHaveCount(0);
  await vendors.getByText("Add vendor").click();
  await vendors.getByLabel("Vendor for Pizza").fill("Luigi’s");
  await vendors.getByLabel("Phone or email for Pizza").fill("+34 600 111 222");
  await expectFitsSmallScreens(page, main);
  await vendors.getByRole("button", { name: "Save vendor" }).click();
  await expect(vendors.getByRole("link", { name: "+34 600 111 222" })).toHaveAttribute("href", "tel:+34600111222");
  await vendors.getByRole("combobox", { name: "Status of Pizza" }).selectOption("booked");
  await expect(vendors).toContainText("1 of 1 booked");

  // Going back loses nothing.
  await steps.getByRole("button", { name: "Decide" }).click();
  await expect(page.getByRole("checkbox", { name: "Keep Karaoke" })).not.toBeChecked();
  await expect(page.getByLabel("Price of Karaoke")).toHaveValue("90");
  await page.getByRole("checkbox", { name: "Keep Karaoke" }).check();
  await expect(total).toContainText("$40.00 over budget");
  await steps.getByRole("button", { name: "Plan" }).click();
  await expect(vendors).toContainText("1 of 2 booked");
  await page.reload();
  await expect(vendors).toContainText("Luigi’s");
});

test("counts the place and other costs when deciding", async ({ page, user }) => {
  const event = await user.db
    .from("events")
    .insert({ title: "Birthday", starts_at: "2027-03-05T18:00", step: "deciding", budget: 500 })
    .select("id")
    .single();
  expect(event.error).toBeNull();
  const p_event_id = event.data?.id ?? "";
  const id = crypto.randomUUID();
  const venue = { p_location: "Retiro Park", p_place_id: id, p_name: "Retiro Park", p_address: "", p_city: id };
  expect((await user.db.rpc("set_event_place", { p_event_id, ...venue })).error).toBeNull();
  await user.db.from("expenses").insert({ event_id: p_event_id, label: "Invitations", planned: 50 });
  await page.goto(`/events/${event.data?.id}/ideas`);

  await page.getByLabel("Price of Retiro Park").fill("300");
  await page.getByLabel("Price of Retiro Park").blur();

  await expect(page.getByRole("status", { name: "Total" })).toContainText("$150.00 left");
  await expect(page.getByText("Other costs")).toBeVisible();
});
