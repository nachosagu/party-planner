import type { Page } from "@playwright/test";
import { expect, expectFitsSmallScreens, test, type TestUser } from "./fixtures";

const TITLE = "Ana & Leo’s birthday";

interface SharedParty {
  readonly path: string;
  readonly invitation: string;
}

async function createParty(owner: TestUser): Promise<SharedParty> {
  const event = await owner.db
    .from("events")
    .insert({ title: TITLE, starts_at: "2027-03-05T18:00" })
    .select("id, collaborator_token")
    .single();
  expect(event.error).toBeNull();
  return { path: `/events/${event.data?.id}`, invitation: `/join/${event.data?.collaborator_token}` };
}

async function join(page: Page, invitation: string, name: string): Promise<void> {
  await page.goto(invitation);
  await page.getByLabel("Your name").fill(name);
  await page.getByRole("button", { name: "Join the party" }).click();
  await expect(page.getByRole("heading", { name: "Planning together" })).toBeVisible();
}

const planners = (page: Page) => page.getByRole("list", { name: "Planning together" }).getByRole("listitem");

test("shares a party by WhatsApp and plans it with a friend", async ({ page, user, createUser, openAs }) => {
  const { path } = await createParty(user);
  await page.goto(path);
  await expectFitsSmallScreens(page, page.getByRole("main"));
  const whatsapp = page.getByRole("link", { name: "Invite by WhatsApp" });
  await expect(whatsapp).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=.*http/);
  const message = new URL((await whatsapp.getAttribute("href")) ?? "").searchParams.get("text") ?? "";
  expect(message).toContain(TITLE);
  const link = /http\S+\/join\/[\w-]+$/.exec(message)?.[0] ?? "";
  expect(link).not.toBe("");

  const friend = await openAs(await createUser());
  await friend.goto(link);
  await expect(friend.getByRole("heading", { name: TITLE })).toBeVisible();
  await expectFitsSmallScreens(friend, friend.getByRole("main"));
  // Opening the link is not enough to join.
  await page.reload();
  await expect(planners(page)).toHaveCount(1);
  await join(friend, link, "Marta");
  await expect(planners(friend).filter({ hasText: "Marta" })).toContainText("you");
  await friend.getByText("Edit party").click();
  await friend.getByLabel("Party name").fill("Surprise party");
  await friend.getByRole("button", { name: "Save" }).click();
  await expect(friend.getByRole("heading", { name: "Surprise party" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Surprise party" })).toBeVisible();
  await expect(planners(page).filter({ hasText: "Marta" })).toBeVisible();
  await expectFitsSmallScreens(page, page.getByRole("main"));

  await friend.goto("/events");
  await expect(friend.getByRole("listitem").filter({ hasText: "Surprise party" })).toContainText("Shared with you");
  await page.goto("/events");
  await expect(page.getByRole("listitem").filter({ hasText: "Surprise party" })).not.toContainText("Shared with you");
});

test("signs a friend in and brings them back to the invitation", async ({ page, createUser, signInLink }) => {
  const [owner, friend] = [await createUser(), await createUser()];
  const { invitation } = await createParty(owner);

  await page.goto(invitation);
  await expect(page.getByRole("heading", { name: TITLE })).toBeVisible();
  await expect(page.getByRole("button", { name: "Join the party" })).toHaveCount(0);
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await page.getByRole("link", { name: "Sign in to join" }).click();
  await page.getByLabel("Email").fill(friend.email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Check your email");
  await page.goto(await signInLink(friend.email));

  await page.getByLabel("Your name").fill("Marta");
  await page.getByRole("button", { name: "Join the party" }).click();
  await expect(planners(page).filter({ hasText: "Marta" })).toBeVisible();
});

test("a removed collaborator loses the party and cannot use the old link", async ({ page, user, createUser, openAs }) => {
  const { path, invitation } = await createParty(user);
  const friend = await openAs(await createUser());
  await join(friend, invitation, "Marta");

  await page.goto(path);
  page.on("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Remove Marta" }).click();
  await expect(planners(page)).toHaveCount(1);

  for (const address of [path, invitation]) {
    await friend.goto(address);
    await expect(friend.getByRole("heading", { name: "We couldn’t find that" }), address).toBeVisible();
  }
});

test("a collaborator can leave, but not delete the party or remove others", async ({ page, user, createUser, openAs }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  const { path, invitation } = await createParty(await createUser());
  await join(await openAs(await createUser()), invitation, "Luis");
  await join(page, invitation, "Marta");

  await expect(planners(page)).toHaveCount(3);
  await expect(page.getByRole("button", { name: /^Remove/ })).toHaveCount(0);
  await page.getByText("Edit party").click();
  await expect(page.getByRole("button", { name: "Save" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete party" })).toHaveCount(0);
  await expectFitsSmallScreens(page, page.getByRole("main"));

  page.on("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Leave party" }).click();
  await expect(page).toHaveURL(/\/events$/);
  // By role, because Next.js keeps the previous page hidden in the document.
  await expect(page.getByRole("heading", { name: "Your parties" })).toBeVisible();
  await expect(page.getByRole("heading", { name: TITLE })).toHaveCount(0);
  await page.goto(path);
  await expect(page.getByRole("heading", { name: "We couldn’t find that" })).toBeVisible();
});

test("opens the party directly for someone already planning it", async ({ page, user }) => {
  const { path, invitation } = await createParty(user);

  await page.goto(invitation);

  await expect(page).toHaveURL(new RegExp(`${path}$`));
});

test("explains an invitation that does not exist", async ({ page }) => {
  await page.goto(`/join/${crypto.randomUUID()}`);

  await expect(page.getByRole("heading", { name: "We couldn’t find that" })).toBeVisible();
});
