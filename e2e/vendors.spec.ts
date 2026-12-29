import type { Page } from "@playwright/test";
import { createVendor, expect, expectFitsSmallScreens, test, type TestUser } from "./fixtures";

async function createParty(user: TestUser): Promise<string> {
  const event = await user.db.from("events").insert({ title: "Birthday", starts_at: "2027-03-05T18:00" }).select("id").single();
  expect(event.error).toBeNull();
  return `/events/${event.data?.id}`;
}

const uniqueName = (): string => `Mario ${crypto.randomUUID().slice(0, 8)}`;

async function searchIdeas(page: Page, text: string): Promise<void> {
  await page.getByRole("searchbox", { name: "Search ideas" }).fill(text);
}

test("adds a missing vendor to the catalogue and then to a party", async ({ page, user }) => {
  const party = await createParty(user);
  const name = uniqueName();
  await page.goto(`${party}/add`);

  // It is not there yet.
  await searchIdeas(page, name);
  await expect(page.getByText(`No vendors found for “${name}”.`)).toBeVisible();
  await page.getByRole("link", { name: "Add a vendor" }).click();
  await expect(page.getByRole("heading", { name: "Add a vendor" })).toBeVisible();
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await page.getByLabel("Vendor name").fill(name);
  await page.getByLabel("City").fill("Madrid");
  await page.getByLabel("Phone (optional)").fill("+34 600 111 222");
  await page.getByLabel("What do they offer?").fill("Pizza");
  await page.getByRole("combobox", { name: "Type", exact: true }).fill("food");
  await page.getByRole("option", { name: "Food", exact: true }).click();
  await page.getByLabel("Price of each one (optional)").fill("80");
  await page.getByRole("button", { name: "Add vendor" }).click();

  // Its own page.
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page).toHaveURL(/\/vendors\/[\w-]+$/);
  await expect(page.getByRole("main")).toContainText("Community");
  await expect(page.getByRole("main")).toContainText("0 recommendations");
  await expect(page.getByRole("link", { name: "+34 600 111 222" })).toHaveAttribute("href", "tel:+34600111222");
  await expectFitsSmallScreens(page, page.getByRole("main"));

  // Now it is an idea, and its contact comes along to the plan.
  await page.goto(`${party}/add`);
  await searchIdeas(page, name);
  await page.getByRole("button", { name: `Add Pizza from ${name}` }).click();
  await page.getByRole("link", { name: "Done · 1 in your plan" }).click();
  await expect(page.getByRole("region", { name: "Your plan" })).toContainText(name);
  await page.getByRole("button", { name: "Decide what to keep" }).click();
  await page.getByRole("button", { name: "Start planning" }).click();
  const vendors = page.getByRole("region", { name: "Vendors" });
  await expect(vendors).toContainText(name);
  await expect(vendors.getByRole("link", { name: "+34 600 111 222" })).toBeVisible();
});

test("labels a business added by its owner as a store", async ({ page, user }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  await page.goto("/events");
  await page.getByRole("link", { name: "Add your business" }).click();

  const name = uniqueName();
  await page.getByLabel("Vendor name").fill(name);
  await page.getByLabel("City").fill("Madrid");
  await page.getByLabel("What do they offer?").fill("Pizza");
  await page.getByRole("combobox", { name: "Type", exact: true }).fill("food");
  await page.getByRole("option", { name: "Food", exact: true }).click();
  await page.getByRole("checkbox", { name: "This is my business" }).check();
  await page.getByRole("button", { name: "Add vendor" }).click();

  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Store");
  // Recommending your own store would not count.
  await expect(page.getByRole("button", { name: "Recommend to a friend" })).toHaveCount(0);
});

test("compares the same thing from two vendors in one party", async ({ page, user }) => {
  const offer = `Pizza ${crypto.randomUUID().slice(0, 8)}`;
  const [first, second] = [await createVendor(user, { offer }), await createVendor(user, { offer })];
  const party = await createParty(user);
  await page.goto(`${party}/add`);

  await searchIdeas(page, offer);
  await page.getByRole("button", { name: `Add ${offer} from ${first.name}` }).click();
  await page.getByRole("button", { name: `Add ${offer} from ${second.name}` }).click();
  await page.getByRole("link", { name: "Done · 2 in your plan" }).click();
  await page.getByRole("button", { name: "Decide what to keep" }).click();

  await expect(page.getByLabel(`Price of ${offer} from ${first.name}`)).toBeVisible();
  await expect(page.getByLabel(`Price of ${offer} from ${second.name}`)).toBeVisible();
  await expectFitsSmallScreens(page, page.getByRole("main"));
});

test("shows a promoted vendor first until its promotion ends", async ({ page, user, promote }) => {
  const offer = `Pizza ${crypto.randomUUID().slice(0, 8)}`;
  await createVendor(user, { offer });
  const paid = await createVendor(user, { offer });
  await createVendor(user, { offer });
  const party = await createParty(user);
  const results = page.getByRole("list", { name: "Ideas" }).getByRole("listitem");

  await promote(paid.id, "2999-01-01T00:00:00Z");
  await page.goto(`${party}/add`);
  await searchIdeas(page, offer);
  await expect(results).toHaveCount(3);
  await expect(results.first()).toContainText(paid.name);
  await expect(results.first()).toContainText("Promoted");
  await expectFitsSmallScreens(page, page.getByRole("main"));

  await promote(paid.id, "2020-01-01T00:00:00Z");
  await page.reload();
  await searchIdeas(page, offer);
  await expect(results).toHaveCount(3);
  await expect(page.getByRole("list", { name: "Ideas" })).not.toContainText("Promoted");
});

test("counts a recommendation once when the friend opens it", async ({ page, user, createUser, browser, baseURL }) => {
  const vendor = await createVendor(await createUser());
  await page.goto(`/vendors/${vendor.id}`);
  expect(user.cookies.length).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Recommend to a friend" }).click();
  const link = await page.getByRole("textbox", { name: "Link for your friend" }).inputValue();
  expect(link).toMatch(/\/recommend\/[\w-]+$/);
  await expectFitsSmallScreens(page, page.getByRole("main"));

  // Opening your own link doesn't count.
  await page.goto(link);
  await expect(page.getByRole("heading", { name: vendor.name })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("0 recommendations");

  const friend = await createUser();
  const friendContext = await browser.newContext();
  await friendContext.addCookies(friend.cookies.map((cookie) => ({ ...cookie, url: baseURL ?? "" })));
  const friendPage = await friendContext.newPage();
  for (const visit of ["first", "second"]) {
    await friendPage.goto(link);
    await expect(friendPage.getByRole("heading", { name: vendor.name }), visit).toBeVisible();
    await expect(friendPage.getByRole("main"), visit).toContainText("1 recommendation");
  }
  await friendContext.close();
});

test("signs a friend in and brings them back to the recommendation", async ({ page, createUser, signInLink }) => {
  const [recommender, friend] = [await createUser(), await createUser()];
  const vendor = await createVendor(recommender);
  const token = await recommender.db.rpc("recommend_vendor", { p_vendor_id: vendor.id });
  expect(token.error).toBeNull();

  await page.goto(`/recommend/${token.data}`);
  await expect(page.getByRole("main")).toContainText(vendor.name);
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await page.getByRole("link", { name: "Sign in to see it" }).click();
  await page.getByLabel("Email").fill(friend.email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Check your email");
  await page.goto(await signInLink(friend.email));

  await expect(page.getByRole("heading", { name: vendor.name })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("1 recommendation");
});
