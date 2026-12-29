import type { Page } from "@playwright/test";
import { expect, expectFitsSmallScreens, test, type TestUser } from "./fixtures";

const RECEIPT = { name: "receipt.png", mimeType: "image/png", buffer: Buffer.from("not really a picture") };

/** A party with a budget of 2000 and a cake of 1000. */
async function createParty(user: TestUser, startsAt = "2027-03-05T18:00"): Promise<string> {
  const event = await user.db
    .from("events")
    .insert({ title: "Birthday", starts_at: startsAt, step: "deciding", budget: 2000 })
    .select("id")
    .single();
  if (event.error) throw event.error;
  const item = await user.db.from("event_items").insert({ event_id: event.data.id, name: "Cake", price: 1000 });
  if (item.error) throw item.error;
  return event.data.id;
}

const paymentsOf = (page: Page) => page.getByRole("group", { name: "Payments for Cake" });
const total = (page: Page) => page.getByRole("status", { name: "Total" });

async function startPayment(page: Page, amount: string): Promise<void> {
  await paymentsOf(page).getByText("Payments", { exact: true }).click();
  await paymentsOf(page).getByRole("button", { name: "Add payment" }).click();
  await paymentsOf(page).getByLabel("Amount (MXN)").fill(amount);
}
const savePayment = (page: Page) => paymentsOf(page).getByRole("button", { name: "Save payment" }).click();

test("records a transfer with its commission, labels and receipt, and loses it when the idea is cancelled", async ({ page, user }) => {
  await page.goto(`/events/${await createParty(user)}`);
  const payments = paymentsOf(page);

  await startPayment(page, "300");
  await payments.getByRole("radio", { name: "Transfer" }).check();
  await payments.getByLabel("Commission (optional)").fill("10");
  await payments.getByLabel("Charged by").selectOption("Bank");
  await payments.getByRole("button", { name: "Down payment" }).click();
  await payments.getByLabel("Labels (optional)").fill("Three tiers");
  await payments.getByRole("button", { name: "Add label" }).click();
  await payments.getByLabel("Receipts (optional)").setInputFiles(RECEIPT);
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await savePayment(page);

  // The commission is on top of the price.
  await expect(payments).toContainText("Paid MX$300.00 of MX$1,000.00");
  await expect(total(page)).toContainText("Estimated total MX$1,010.00");
  for (const text of ["Transfer", "MX$10.00 commission (Bank)", "Down payment", "Three tiers"]) {
    await expect(payments.getByRole("listitem").first()).toContainText(text);
  }
  await expectFitsSmallScreens(page, page.getByRole("main"));
  const receipt = payments.getByRole("link", { name: "receipt.png" });
  const opened = await page.request.get((await receipt.getAttribute("href")) ?? "");
  expect(await opened.text()).toBe("not really a picture");

  // Changing your mind keeps the idea and its payment.
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("checkbox", { name: "Keep Cake" }).click();
  await expect(page.getByRole("checkbox", { name: "Keep Cake" })).toBeChecked();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("checkbox", { name: "Keep Cake" }).click();
  await expect(payments.getByRole("listitem").first()).toContainText("Lost");
  await expect(total(page)).toContainText("Estimated total MX$310.00");

  await page.getByRole("button", { name: "Start planning" }).click();
  const lost = page.getByRole("region", { name: "Lost payments" });
  await expect(lost).toContainText("Cake");
  await expect(lost).toContainText("MX$310.00");
});

test("marks one payment as lost, and undoes it", async ({ page, user }) => {
  await page.goto(`/events/${await createParty(user)}`);
  const payments = paymentsOf(page);
  await startPayment(page, "300");
  await savePayment(page);
  await expect(payments).toContainText("Paid MX$300.00 of MX$1,000.00");

  await payments.getByRole("button", { name: "Mark as lost" }).click();
  await expect(total(page)).toContainText("Estimated total MX$1,300.00");
  await payments.getByRole("button", { name: "Not lost" }).click();

  await expect(total(page)).toContainText("Estimated total MX$1,000.00");
  page.once("dialog", (dialog) => dialog.accept());
  await payments.getByRole("button", { name: "Remove payment" }).click();
  await expect(payments.getByRole("listitem")).toHaveCount(0);
});

test("reminds to ask for a security deposit after the party", async ({ page, user }) => {
  await page.goto(`/events/${await createParty(user, "2026-01-05T18:00")}`);
  const payments = paymentsOf(page);
  await startPayment(page, "500");
  await payments.getByLabel("Includes a security deposit").check();
  await payments.getByLabel("Security deposit amount").fill("600");
  await savePayment(page);
  await expect(payments.getByRole("alert")).toContainText("The deposit can’t be more than the payment.");
  await payments.getByLabel("Security deposit amount").fill("200");
  await savePayment(page);

  // The deposit comes back, so it is not part of the cost.
  await expect(payments).toContainText("Paid MX$300.00 of MX$1,000.00");
  await expect(total(page)).toContainText("Estimated total MX$1,000.00");
  const deposits = page.getByRole("region", { name: "Security deposits to get back" });
  await expect(deposits).toContainText("The party is over. Ask for these deposits back.");
  await expect(deposits).toContainText("Cake");
  await expect(deposits).toContainText("MX$200.00");
  await expectFitsSmallScreens(page, page.getByRole("main"));

  // The vendor kept 50 for damages.
  await deposits.getByLabel("Amount you got back").fill("150");
  await deposits.getByRole("button", { name: "Got it back" }).click();
  await expect(deposits).toHaveCount(0);
  await expect(payments).toContainText("Got back MX$150.00 of the MX$200.00 deposit");
  await expect(total(page)).toContainText("Estimated total MX$1,050.00");
});

test("keeps the payment when its receipt fails to upload, and tries again", async ({ page, user }) => {
  await page.goto(`/events/${await createParty(user)}`);
  const payments = paymentsOf(page);
  await page.route("**/storage/v1/object/upload/sign/**", (route) => route.abort());
  await startPayment(page, "300");
  await payments.getByLabel("Receipts (optional)").setInputFiles(RECEIPT);
  await savePayment(page);

  await expect(payments.getByRole("alert")).toContainText("receipt.png");
  await expect(payments).toContainText("Paid MX$300.00 of MX$1,000.00");
  await page.unroute("**/storage/v1/object/upload/sign/**");
  await payments.getByRole("button", { name: "Try again" }).click();

  await expect(payments.getByRole("link", { name: "receipt.png" })).toBeVisible();
  await expect(payments.getByRole("alert")).toHaveCount(0);
});

test("edits every detail of a payment", async ({ page, user }) => {
  await page.goto(`/events/${await createParty(user)}`);
  const payments = paymentsOf(page);
  await startPayment(page, "300");
  await payments.getByRole("button", { name: "Down payment" }).click();
  await savePayment(page);
  await expect(payments).toContainText("Paid MX$300.00 of MX$1,000.00");

  await payments.getByRole("button", { name: "Edit payment" }).click();
  await expect(payments.getByLabel("Amount (MXN)")).toHaveValue("300");
  await payments.getByLabel("Amount (MXN)").fill("999");
  await payments.getByRole("button", { name: "Cancel" }).click();
  await expect(payments).toContainText("Paid MX$300.00 of MX$1,000.00");

  await payments.getByRole("button", { name: "Edit payment" }).click();
  await expect(payments.getByLabel("Amount (MXN)")).toHaveValue("300");
  await payments.getByLabel("Amount (MXN)").fill("500");
  await payments.getByLabel("Date paid").fill("2026-11-20");
  await payments.getByRole("radio", { name: "Transfer" }).check();
  await payments.getByLabel("Commission (optional)").fill("15");
  await payments.getByLabel("Charged by").selectOption("Store");
  await payments.getByLabel("Includes a security deposit").check();
  await payments.getByLabel("Security deposit amount").fill("100");
  await payments.getByRole("button", { name: "Remove label Down payment" }).click();
  await payments.getByRole("button", { name: "Final payment" }).click();
  await expectFitsSmallScreens(page, page.getByRole("main"));
  await payments.getByRole("button", { name: "Save changes" }).click();

  await expect(payments).toContainText("Paid MX$400.00 of MX$1,000.00");
  await expect(total(page)).toContainText("Estimated total MX$1,015.00");
  const row = payments.getByRole("listitem").first();
  for (const text of ["Transfer · Nov 20, 2026", "MX$15.00 commission (Store)", "Final payment", "MX$100.00 security deposit"]) {
    await expect(row).toContainText(text);
  }
  await expect(row).not.toContainText("Down payment");
});

test("starts a new party and its payments in Mexican pesos", async ({ page, user }) => {
  expect(user.cookies.length).toBeGreaterThan(0);
  await page.goto("/events/new");
  await page.getByLabel("Party name").fill("Birthday");
  await page.getByRole("button", { name: "Create party" }).click();
  await page.getByRole("link", { name: "Add ideas" }).click();
  await page.getByRole("searchbox", { name: "Search ideas" }).fill("Cake");
  await page.getByRole("button", { name: "Add “Cake” to Food" }).click();
  await page.getByRole("link", { name: "Done · 1 in your plan" }).click();
  await page.getByRole("button", { name: "Decide what to keep" }).click();

  await startPayment(page, "300");
  await savePayment(page);

  await expect(paymentsOf(page)).toContainText("Paid MX$300.00");
});
