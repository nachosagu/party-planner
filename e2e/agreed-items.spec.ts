import type { Page } from "@playwright/test";
import type { PartyStep } from "../src/lib/database.types";
import { expect, expectFitsSmallScreens, test, type TestUser } from "./fixtures";

/** A party being planned, with a budget of 10000 and a catering that was estimated at 3000. */
async function createParty(user: TestUser, step: PartyStep = "planning"): Promise<string> {
  const event = await user.db
    .from("events")
    .insert({ title: "Birthday", starts_at: "2027-03-05T18:00", step, budget: 10000 })
    .select("id")
    .single();
  if (event.error) throw event.error;
  const item = await user.db.from("event_items").insert({ event_id: event.data.id, name: "Catering", price: 3000 });
  if (item.error) throw item.error;
  return event.data.id;
}

const agreedOf = (page: Page) => page.getByRole("group", { name: "Items for Catering" });
const total = (page: Page) => page.getByRole("status", { name: "Total" });
const goToStep = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name }).click();

async function addItem(page: Page, description: string, price?: string, deposit?: string): Promise<void> {
  const agreed = agreedOf(page);
  await agreed.getByRole("button", { name: "Add item" }).click();
  await agreed.getByLabel("Description").fill(description);
  if (price !== undefined) await agreed.getByLabel("Price (MXN)").fill(price);
  if (deposit !== undefined) {
    await agreed.getByLabel("Requires a security deposit").check();
    await agreed.getByLabel("Security deposit (MXN)").fill(deposit);
  }
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await agreed.getByRole("button", { name: "Save item" }).click();
  await expect(agreed.getByRole("listitem").filter({ hasText: description })).toBeVisible();
}

async function priceItem(page: Page, description: string, price: string): Promise<void> {
  const items = agreedOf(page);
  await items.getByRole("button", { name: `Edit ${description}` }).click();
  await items.getByLabel("Price (MXN)").fill(price);
  await items.getByRole("button", { name: "Save item" }).click();
  await expect(items.getByRole("listitem").filter({ hasText: description })).not.toContainText("No price yet");
}

test("agrees on items with a vendor, and their total becomes its price", async ({ page, user }) => {
  await page.goto(`/events/${await createParty(user)}`);
  const agreed = agreedOf(page);
  await agreed.getByText("Items", { exact: true }).click();

  await addItem(page, "Tacos for 50 people", "4000");
  await addItem(page, "Table rental", "800", "500");

  await expect(agreed).toContainText("$4,800.00 · $500.00 deposit");
  await expect(agreed.getByRole("listitem").filter({ hasText: "Table rental" })).toContainText("$500.00 security deposit");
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
  const catering = page.getByRole("listitem").filter({ has: page.getByRole("checkbox", { name: "Keep Catering" }) });
  await expect(catering).toContainText("Total of 2 items");
  await expect(page.getByLabel("Price of Catering")).toHaveText("$4,800.00");
  await expect(page.getByRole("spinbutton", { name: "Price of Catering" })).toHaveCount(0);
  await expectFitsSmallScreens(page, page.getByRole("main"));
});

test("edits and removes agreed items, going back to the estimated price", async ({ page, user }) => {
  await page.goto(`/events/${await createParty(user)}`);
  const agreed = agreedOf(page);
  await agreed.getByText("Items", { exact: true }).click();
  await addItem(page, "Table rental", "800", "500");

  await agreed.getByRole("button", { name: "Edit Table rental" }).click();
  await expect(agreed.getByLabel("Security deposit (MXN)")).toHaveValue("500");
  await agreed.getByLabel("Description").fill("Tables and chairs");
  await agreed.getByLabel("Price (MXN)").fill("950.50");
  await agreed.getByLabel("Requires a security deposit").uncheck();
  await agreed.getByRole("button", { name: "Save item" }).click();
  await expect(agreed.getByRole("listitem")).toContainText("Tables and chairs");
  await expect(agreed.getByRole("listitem")).toContainText("$950.50");
  await expect(agreed).not.toContainText("deposit");

  page.once("dialog", (dialog) => dialog.accept());
  await agreed.getByRole("button", { name: "Remove Tables and chairs" }).click();
  await expect(agreed.getByRole("listitem")).toHaveCount(0);

  await goToStep(page, "Decide");
  await expect(page.getByRole("spinbutton", { name: "Price of Catering" })).toHaveValue("3000");
  await expect(total(page)).toContainText("Estimated total $3,000.00");
});

test("lists items while thinking of ideas, and prices them later", async ({ page, user }) => {
  await page.goto(`/events/${await createParty(user, "ideas")}`);
  const items = agreedOf(page);
  await items.getByText("Items", { exact: true }).click();
  await addItem(page, "Tacos");
  await addItem(page, "Dessert table");
  await expect(items).toContainText("2 without a price");

  // Nothing has to be unfolded to see them again.
  await page.reload();
  await expect(items.getByText("Dessert table")).toBeVisible();
  await expect(items.getByRole("listitem").filter({ hasText: "Tacos" })).toContainText("No price yet");
  await expectFitsSmallScreens(page, page.getByRole("main"));

  // The estimate stays until every item has a price.
  await goToStep(page, "Decide");
  const estimate = page.getByRole("spinbutton", { name: "Price of Catering" });
  await expect(estimate).toHaveValue("3000");
  await expect(total(page)).toContainText("Estimated total $3,000.00");
  await expect(total(page)).toContainText("1 without a price");
  await items.getByText("Items", { exact: true }).click();
  await priceItem(page, "Tacos", "4000");
  await expect(total(page)).toContainText("Estimated total $4,000.00");
  await expect(estimate).toHaveValue("3000");
  await expectFitsSmallScreens(page, page.getByRole("main"));

  await goToStep(page, "Plan");
  await items.getByText("Items", { exact: true }).click();
  await priceItem(page, "Dessert table", "600");
  await goToStep(page, "Decide");
  await expect(total(page)).toContainText("Estimated total $4,600.00");
  await expect(total(page)).not.toContainText("without a price");
  await expect(estimate).toHaveCount(0);
});

test("asks before removing an idea that has items", async ({ page, user }) => {
  await page.goto(`/events/${await createParty(user, "ideas")}`);
  await agreedOf(page).getByText("Items", { exact: true }).click();
  await addItem(page, "Tacos");
  const remove = page.getByRole("button", { name: "Remove Catering" });

  page.once("dialog", (dialog) => dialog.dismiss());
  await remove.click();
  await expect(agreedOf(page)).toContainText("Tacos");

  page.once("dialog", (dialog) => {
    expect(dialog.message()).toBe("Remove Catering and its 1 item?");
    return dialog.accept();
  });
  await remove.click();
  await expect(agreedOf(page)).toHaveCount(0);
});
