import type { Page } from "@playwright/test";
import { expect, expectFitsSmallScreens, test, type TestUser } from "./fixtures";

async function createParty(user: TestUser): Promise<string> {
  const event = await user.db.from("events").insert({ title: "Birthday", starts_at: "2027-03-05T18:00" }).select("id").single();
  expect(event.error).toBeNull();
  return `/events/${event.data?.id}`;
}

const partyNav = (page: Page) => page.getByRole("navigation", { name: "Party pages" });

test("manages the guests on their own page from the first step", async ({ page, user }) => {
  expect((await user.db.from("contacts").insert({ name: "Ana" })).error).toBeNull();
  const party = await createParty(user);
  const nav = partyNav(page);
  const reply = page.getByRole("combobox", { name: "Reply from Ana" });
  await page.goto(party);
  await expect(nav.getByRole("link", { name: "Summary" })).toHaveAttribute("aria-current", "page");

  await nav.getByRole("link", { name: "Guests" }).click();
  await expect(page).toHaveURL(new RegExp(`${party}/guests$`));
  await expect(page.getByRole("heading", { name: "Guests", level: 1 })).toBeVisible();
  await expect(page).toHaveTitle("Guests | Party Planner");
  await expect(nav.getByRole("link", { name: "Guests" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("main")).toContainText("Birthday");
  await expect(page.getByText("Nobody yet")).toBeVisible();
  await page.getByLabel("Add guests").fill("Ana");
  await page.getByRole("option", { name: "Ana" }).click();
  await expect(page.getByText("0 coming, 1 yet to reply")).toBeVisible();
  await reply.selectOption("yes");
  await expect(page.getByText("1 coming, 0 yet to reply")).toBeVisible();
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await page.reload();
  await expect(reply).toHaveValue("yes");

  await nav.getByRole("link", { name: "Summary" }).click();
  await expect(page.getByRole("region", { name: "Cost" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Summary" })).toHaveAttribute("aria-current", "page");
});

test("sets how many people are expected on the guests page, and nowhere else", async ({ page, user }) => {
  const party = await createParty(user);
  const event_id = party.replace("/events/", "");
  expect((await user.db.from("event_items").insert({ event_id, name: "Cake" })).error).toBeNull();
  await page.goto(`${party}/guests`);
  await expect(page.getByRole("group", { name: "People expected" })).toBeVisible();

  await page.getByLabel("Adults").fill("50");
  await page.getByLabel("Kids").fill("10");
  await page.getByLabel("Kids").blur();

  await expect(page.getByText("60 people expected · 0 confirmed")).toBeVisible();
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await page.reload();
  await expect(page.getByLabel("Adults")).toHaveValue("50");
  await expect(page.getByLabel("Kids")).toHaveValue("10");
  await partyNav(page).getByRole("link", { name: "Summary" }).click();
  await expect(page.getByRole("region", { name: "Guests" })).toContainText("60 people expected");
  for (const { step, ready } of [
    { step: "ideas", ready: "Your plan" },
    { step: "deciding", ready: "What do you really want?" },
  ] as const) {
    expect((await user.db.from("events").update({ step }).eq("id", event_id)).error).toBeNull();
    await page.goto(`${party}/ideas`);
    await expect(page.getByRole("heading", { name: ready })).toBeVisible();
    await expect(page.getByLabel("Adults")).toHaveCount(0);
  }
});

for (const width of [320, 375, 768, 1280]) {
  test(`keeps the sidenav at the left edge of a ${width}px screen`, async ({ page, user }) => {
    const party = await createParty(user);
    const nav = partyNav(page);
    const heading = page.getByRole("heading", { name: "Guests", level: 1 });
    await page.setViewportSize({ width, height: 700 });

    await page.goto(`${party}/guests`);
    await expect(heading).toBeVisible();

    const [navBox, headingBox] = [await nav.boundingBox(), await heading.boundingBox()];
    if (!navBox || !headingBox) throw new Error("The sidenav and the heading should be on the page");
    expect(navBox.x).toBe(0);
    expect(navBox.x + navBox.width).toBeLessThanOrEqual(headingBox.x);
    // Its area reaches the footer, however short the page is.
    await page.setViewportSize({ width, height: 1400 });
    const [area, footer] = [await page.getByRole("complementary").boundingBox(), await page.getByRole("contentinfo").boundingBox()];
    if (!area || !footer) throw new Error("The sidenav and the footer should be on the page");
    expect(Math.abs(area.y + area.height - footer.y)).toBeLessThanOrEqual(1);
    await expectFitsSmallScreens(page, nav);
  });
}

test("keeps the sidenav in view while scrolling, and every page of the party fits beside it", async ({ page, user }) => {
  const party = await createParty(user);
  const event_id = party.replace("/events/", "");
  const items = await user.db.from("event_items").insert(
    ["Balloons", "Grandma’s famous seafood paella", "Karaoke"].map((name) => ({ event_id, name })),
  );
  expect(items.error).toBeNull();
  const guests = await user.db.from("guests").insert({ event_id, name: "Maximiliano Fernández de la Torre" });
  expect(guests.error).toBeNull();
  const main = page.getByRole("main");
  await page.setViewportSize({ width: 320, height: 600 });

  for (const { step, ready } of [
    { step: "ideas", ready: "Your plan" },
    { step: "deciding", ready: "What do you really want?" },
    { step: "planning", ready: "Vendors" },
  ] as const) {
    expect((await user.db.from("events").update({ step }).eq("id", event_id)).error).toBeNull();
    await page.goto(`${party}/ideas`);
    await expect(page.getByRole("heading", { name: ready })).toBeVisible();
    await expectFitsSmallScreens(page, main);
    await page.getByRole("contentinfo").scrollIntoViewIfNeeded();
    await expect(partyNav(page).getByRole("link", { name: "Guests" })).toBeInViewport({ ratio: 1 });
  }
  for (const path of ["", "/guests", "/add"]) {
    await page.goto(`${party}${path}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectFitsSmallScreens(page, main);
  }
});

test("only shows the navigation inside a party", async ({ page, user }) => {
  const party = await createParty(user);

  await page.goto(`${party}/add`);
  await expect(partyNav(page).getByRole("link", { name: "Ideas" })).toHaveAttribute("aria-current", "page");
  await page.goto("/events");

  await expect(page.getByRole("heading", { name: "Your parties" })).toBeVisible();
  await expect(partyNav(page)).toHaveCount(0);
});

test("does not open the guests of someone else's party", async ({ page, user, createUser }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  const party = await createParty(await createUser());

  await page.goto(`${party}/guests`);

  await expect(page.getByRole("heading", { name: "We couldn’t find that" })).toBeVisible();
  await expect(page.getByLabel("Add guests")).toHaveCount(0);
});
