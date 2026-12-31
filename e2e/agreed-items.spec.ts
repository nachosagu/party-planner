import type { Locator, Page } from "@playwright/test";
import type { Database, PartyStep } from "../src/lib/database.types";
import { expect, expectFitsSmallScreens, test, type TestUser } from "./fixtures";

type EventValues = Partial<Database["public"]["Tables"]["events"]["Insert"]>;

/** A party with a budget of 10000 and a catering that was estimated at 3000. */
async function createParty(user: TestUser, step: PartyStep, values: EventValues = {}): Promise<string> {
  const event = await user.db
    .from("events")
    .insert({ title: "Birthday", starts_at: "2027-03-05T18:00", step, budget: 10000, ...values })
    .select("id")
    .single();
  if (event.error) throw event.error;
  const item = await user.db.from("event_items").insert({ event_id: event.data.id, name: "Catering", price: 3000 });
  if (item.error) throw item.error;
  return `/events/${event.data.id}`;
}

/** What the page shows about the items of the catering. */
const cardOf = (page: Page) => page.getByRole("group", { name: "Items for Catering" });
const modalOf = (page: Page) => page.getByRole("dialog", { name: "Items for Catering" });
const cardTotal = (page: Page) => cardOf(page).getByLabel("Total for Catering");
const total = (page: Page) => page.getByRole("status", { name: "Total", exact: true });
const rowOf = (area: Locator, name: string) => area.getByRole("listitem").filter({ hasText: name });
const goToStep = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name }).click();

async function openItems(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: "Edit items for Catering" }).click();
  await expect(modalOf(page)).toBeVisible();
  return modalOf(page);
}

async function save(page: Page, description: string): Promise<void> {
  const modal = modalOf(page);
  await expectFitsSmallScreens(page, modal);
  await modal.getByRole("button", { name: "Save item" }).click();
  await expect(modal.getByRole("button", { name: `Edit ${description}` })).toBeVisible();
}

const done = (page: Page) => modalOf(page).getByRole("button", { name: "Done" }).click();

test("prices items per unit, per guest and by group size, following the guests", async ({ page, user }) => {
  await page.goto(await createParty(user, "ideas"));
  await expect(cardTotal(page)).toHaveText("$3,000.00");
  const modal = await openItems(page);

  // Without items, it starts with the form.
  await modal.getByLabel("Description").fill("Tacos");
  await modal.getByLabel("Price of each one (MXN)").fill("100");
  await modal.getByRole("button", { name: "One more" }).click();
  await expect(modal.getByRole("status")).toHaveText("2 × $100.00 = $200.00");
  await save(page, "Tacos");

  await modal.getByRole("button", { name: "Add item" }).click();
  await modal.getByLabel("Description").fill("Buffet");
  await modal.getByLabel("Per guest").check();
  await modal.getByLabel("Price per adult (MXN)").fill("120");
  await modal.getByLabel("Price per kid (MXN)").fill("60");
  await save(page, "Buffet");

  await modal.getByRole("button", { name: "Add item" }).click();
  await modal.getByLabel("Description").fill("Waiters");
  await modal.getByLabel("By group size").check();
  await modal.getByLabel("From (people)").fill("1");
  await modal.getByLabel("To (people)").fill("50");
  await modal.getByLabel("Price for the group").fill("400");
  await save(page, "Waiters");
  await done(page);
  await expect(modal).toHaveCount(0);

  const card = cardOf(page);
  await expect(card).toContainText("3 items");
  await expect(card).toContainText("2 without a price");
  await expect(rowOf(card, "Buffet")).toContainText("Enter how many people you expect");
  await page.getByLabel("Adults").fill("40");
  await page.getByLabel("Kids").fill("10");
  await page.getByLabel("Kids").blur();
  await expect(rowOf(card, "Buffet")).toContainText("40 adults × $120.00 + 10 kids × $60.00");
  await expect(rowOf(card, "Buffet")).toContainText("$5,400.00");
  await expect(rowOf(card, "Waiters")).toContainText("$400.00");
  await expect(cardTotal(page)).toHaveText("$6,000.00");
  await expectFitsSmallScreens(page, page.getByRole("main"));

  await goToStep(page, "Decide");
  await expect(total(page)).toContainText("Estimated total $6,000.00");
  await expect(page.getByLabel("Kids")).toHaveValue("10");
  await page.getByLabel("Kids").fill("11");
  await page.getByLabel("Kids").blur();
  await expect(rowOf(card, "Waiters")).toContainText("No price for 51 people");
  await expect(total(page)).toContainText("1 without a price");
  await expectFitsSmallScreens(page, page.getByRole("main"));
});

test("changes how an item is priced, and forgets what isn't saved", async ({ page, user }) => {
  await page.goto(await createParty(user, "ideas", { expected_guests: 50, expected_kids: 10 }));
  const modal = await openItems(page);
  await modal.getByLabel("Description").fill("Buffet");
  await modal.getByLabel("Price of each one (MXN)").fill("100");
  await save(page, "Buffet");

  await modal.getByRole("button", { name: "Edit Buffet" }).click();
  await modal.getByLabel("Quantity").fill("7");
  await modal.getByRole("button", { name: "Cancel" }).click();
  await expect(rowOf(modal, "Buffet")).toContainText("1 × $100.00");

  await modal.getByRole("button", { name: "Edit Buffet" }).click();
  await modal.getByLabel("Per guest").check();
  await modal.getByLabel("Price per adult (MXN)").fill("120");
  await save(page, "Buffet");
  await expect(rowOf(modal, "Buffet")).toContainText("50 guests × $120.00");
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit items for Catering" })).toBeFocused();
  await page.reload();
  await expect(cardTotal(page)).toHaveText("$6,000.00");
});

test("agrees on items with a vendor, and their total becomes its price", async ({ page, user }) => {
  await page.goto(await createParty(user, "planning"));
  const modal = await openItems(page);
  await modal.getByLabel("Description").fill("Tacos for 50 people");
  await modal.getByLabel("Price of each one (MXN)").fill("4000");
  await save(page, "Tacos for 50 people");
  await modal.getByRole("button", { name: "Add item" }).click();
  await modal.getByLabel("Description").fill("Table rental");
  await modal.getByLabel("Price of each one (MXN)").fill("800");
  await modal.getByLabel("Requires a security deposit").check();
  await modal.getByLabel("Security deposit (MXN)").fill("500");
  await save(page, "Table rental");
  await done(page);

  const card = cardOf(page);
  await expect(cardTotal(page)).toHaveText("$4,800.00");
  await expect(card).toContainText("$500.00 deposit");
  await expect(rowOf(card, "Table rental")).toContainText("$500.00 security deposit");
  await expectFitsSmallScreens(page, page.getByRole("main"));

  // Payments are measured against what was agreed.
  const payments = page.getByRole("group", { name: "Payments for Catering" });
  await payments.getByText("Payments", { exact: true }).click();
  await payments.getByRole("button", { name: "Add payment" }).click();
  await payments.getByLabel("Amount (MXN)").fill("300");
  await payments.getByRole("button", { name: "Save payment" }).click();
  await expect(payments).toContainText("Paid $300.00 of $4,800.00");

  // The deposit comes back, so it is not a cost.
  await goToStep(page, "Decide");
  await expect(total(page)).toContainText("Estimated total $4,800.00");
  await expect(total(page)).toContainText("$5,200.00 left");
  await expect(page.getByLabel("Price of Catering")).toHaveText("$4,800.00");
  await expect(page.getByRole("spinbutton", { name: "Price of Catering" })).toHaveCount(0);
});

test("removes items, going back to the estimated price", async ({ page, user }) => {
  await page.goto(await createParty(user, "deciding"));
  const modal = await openItems(page);
  await modal.getByLabel("Description").fill("Tables");
  await modal.getByLabel("Price of each one (MXN)").fill("950.50");
  await save(page, "Tables");
  await expect(total(page)).toContainText("Estimated total $950.50");

  await modal.getByRole("button", { name: "Edit Tables" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await modal.getByRole("button", { name: "Remove Tables" }).click();
  await expect(modal.getByRole("listitem")).toHaveCount(0);
  await expect(modal.getByLabel("Description")).toHaveCount(0);
  await done(page);

  await expect(page.getByRole("spinbutton", { name: "Price of Catering" })).toHaveValue("3000");
  await expect(total(page)).toContainText("Estimated total $3,000.00");
});

test("lists items while thinking of ideas, and prices them later", async ({ page, user }) => {
  await page.goto(await createParty(user, "ideas"));
  const modal = await openItems(page);
  await modal.getByLabel("Description").fill("Tacos");
  await save(page, "Tacos");
  await done(page);
  await expect(rowOf(cardOf(page), "Tacos")).toContainText("No price yet");
  await expect(cardOf(page)).toContainText("1 without a price");

  // The estimate stays until every item has a price.
  await goToStep(page, "Decide");
  await expect(page.getByRole("spinbutton", { name: "Price of Catering" })).toHaveValue("3000");
  await openItems(page);
  await modal.getByRole("button", { name: "Edit Tacos" }).click();
  await modal.getByLabel("Price of each one (MXN)").fill("4000");
  await save(page, "Tacos");
  await done(page);
  await expect(total(page)).toContainText("Estimated total $4,000.00");
  await expect(total(page)).not.toContainText("without a price");
});

test("asks before removing an idea that has items", async ({ page, user }) => {
  await page.goto(await createParty(user, "ideas"));
  const modal = await openItems(page);
  await modal.getByLabel("Description").fill("Tacos");
  await save(page, "Tacos");
  const remove = modal.getByRole("button", { name: "Remove Catering" });

  page.once("dialog", (dialog) => dialog.dismiss());
  await remove.click();
  await expect(rowOf(modal, "Tacos")).toBeVisible();

  page.once("dialog", (dialog) => {
    expect(dialog.message()).toBe("Remove Catering and its 1 item?");
    return dialog.accept();
  });
  await remove.click();
  await expect(cardOf(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Your plan" })).toContainText("Nothing here yet");
});
