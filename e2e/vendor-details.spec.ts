import { createVendor, expect, expectFitsSmallScreens, test } from "./fixtures";

test("lets anyone add a missing phone, and later changes wait for a moderator", async ({
  page, user, createUser, makeModerator, openAs,
}) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  const vendor = await createVendor(await createUser());
  const main = page.getByRole("main");
  await page.goto(`/vendors/${vendor.id}`);
  for (const missing of ["phone", "email", "website", "Instagram", "address", "opening hours", "description"]) {
    await expect(main.getByRole("button", { name: `Add ${missing}` })).toBeVisible();
  }
  await expectFitsSmallScreens(page, main);

  // Nonsense is refused, and a phone shows straight away.
  await main.getByRole("button", { name: "Add phone" }).click();
  await main.getByLabel("Phone").fill("call me");
  await main.getByRole("button", { name: "Save" }).click();
  await expect(main.getByRole("alert")).toHaveText("That doesn’t look right. Check it and try again.");
  await main.getByLabel("Phone").fill("+34 600 111 222");
  await expectFitsSmallScreens(page, main);
  await main.getByRole("button", { name: "Save" }).click();
  await expect(main.getByRole("link", { name: "+34 600 111 222" })).toHaveAttribute("href", "tel:+34600111222");
  await expect(main.getByRole("button", { name: "Add phone" })).toHaveCount(0);

  // Someone else can only suggest another one.
  const other = await openAs(await createUser());
  const otherMain = other.getByRole("main");
  await other.goto(`/vendors/${vendor.id}`);
  await otherMain.getByRole("button", { name: "Suggest a change to phone" }).click();
  await otherMain.getByLabel("Phone").fill("+34 699 999 999");
  await otherMain.getByRole("button", { name: "Send suggestion" }).click();
  await expect(otherMain.getByRole("status")).toHaveText("Thank you. A moderator will review your change.");
  await expect(otherMain.getByRole("link", { name: "+34 600 111 222" })).toBeVisible();

  const moderator = await createUser();
  await makeModerator(moderator);
  const moderation = await openAs(moderator);
  await moderation.goto("/moderation");
  const suggestion = moderation
    .getByRole("region", { name: "Suggested changes" })
    .getByRole("listitem")
    .filter({ hasText: vendor.name });
  await expect(suggestion).toContainText("+34 600 111 222");
  await expect(suggestion).toContainText("+34 699 999 999");
  await expectFitsSmallScreens(moderation, moderation.getByRole("main"));
  await suggestion.getByRole("button", { name: "Accept" }).click();
  await expect(suggestion).toHaveCount(0);

  await page.reload();
  await expect(main.getByRole("link", { name: "+34 699 999 999" })).toBeVisible();
});

test("lets a moderator undo what the community added", async ({ page, user, createUser, makeModerator }) => {
  const vendor = await createVendor(await createUser());
  const added = await user.db.rpc("save_vendor_detail", { p_vendor_id: vendor.id, p_field: "address", p_value: "Fake street 1" });
  expect(added.error).toBeNull();
  await makeModerator(user);
  await page.goto("/moderation");
  const addition = page
    .getByRole("region", { name: "Latest additions" })
    .getByRole("listitem")
    .filter({ hasText: vendor.name });

  await expect(addition).toContainText("Fake street 1");
  await addition.getByRole("button", { name: "Undo" }).click();

  await expect(addition).toHaveCount(0);
  await page.goto(`/vendors/${vendor.id}`);
  await expect(page.getByRole("button", { name: "Add address" })).toBeVisible();
});

test("lets the creator change anything directly", async ({ page, user }) => {
  const vendor = await createVendor(user);
  const main = page.getByRole("main");
  await page.goto(`/vendors/${vendor.id}`);

  await main.getByRole("button", { name: "Edit city" }).click();
  await main.getByLabel("City").fill("Sevilla");
  await main.getByRole("button", { name: "Save" }).click();
  await expect(main).toContainText("Sevilla");
  await main.getByRole("button", { name: "Add website" }).click();
  await main.getByLabel("Website").fill("luigi.example");
  await main.getByRole("button", { name: "Save" }).click();

  await expect(main.getByRole("link", { name: "luigi.example" })).toHaveAttribute("href", "https://luigi.example");
});

test("lets anyone add something else a vendor offers", async ({ page, user, createUser }) => {
  const vendor = await createVendor(await createUser());
  const main = page.getByRole("main");
  await page.goto(`/vendors/${vendor.id}`);

  await main.getByRole("button", { name: "Add something they offer" }).click();
  await main.getByLabel("What do they offer?").fill("Karaoke");
  await main.getByRole("combobox", { name: "Type", exact: true }).fill("entertainment");
  await main.getByRole("option", { name: "Entertainment", exact: true }).click();
  await main.getByLabel("Price of each one (optional)").fill("50");
  await expectFitsSmallScreens(page, main);
  await main.getByRole("button", { name: "Add offer" }).click();
  await expect(main.getByRole("listitem").filter({ hasText: "Karaoke" })).toContainText("MX$50.00 each");

  // The same thing twice is refused.
  await main.getByRole("button", { name: "Add something they offer" }).click();
  await main.getByLabel("What do they offer?").fill("Karaoke");
  await main.getByRole("combobox", { name: "Type", exact: true }).fill("entertainment");
  await main.getByRole("option", { name: "Entertainment", exact: true }).click();
  await main.getByRole("button", { name: "Add offer" }).click();
  await expect(main.getByRole("alert")).toHaveText("This vendor already has that.");

  const event = await user.db.from("events").insert({ title: "Birthday", starts_at: "2027-03-05T18:00" }).select("id").single();
  await page.goto(`/events/${event.data?.id}/add`);
  await page.getByRole("searchbox", { name: "Search ideas" }).fill(vendor.name);
  await expect(page.getByRole("button", { name: `Add Karaoke from ${vendor.name}` })).toBeVisible();
});
