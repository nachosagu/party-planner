import type { Pricing } from "../src/utils/pricing";
import { createVendor, expect, test, type TestUser, type TestVendor } from "./fixtures";

const offerOf = async (user: TestUser, vendor: TestVendor) => {
  const { data, error } = await user.db.from("vendor_offers").select("id, pricing").eq("vendor_id", vendor.id).single();
  if (error) throw error;
  return data;
};

test("starts new parties and vendors in Mexican pesos", async ({ createUser }) => {
  const user = await createUser();
  const vendor = await createVendor(user);

  const event = await user.db.from("events").insert({ title: "Party", starts_at: "2027-01-01T10:00" }).select("currency").single();
  const saved = await user.db.from("vendors").select("currency").eq("id", vendor.id).single();

  expect([event.data?.currency, saved.data?.currency]).toEqual(["MXN", "MXN"]);
});

test("refuses prices that make no sense", async ({ createUser }) => {
  const user = await createUser();
  const vendor = await createVendor(user);
  const { id } = await offerOf(user, vendor);
  const range = (...ranges: ReadonlyArray<unknown>) => ({ kind: "range", ranges });
  const wrong: ReadonlyArray<unknown> = [
    {},
    [],
    "free",
    { kind: "other", price: 1 },
    { kind: "item" },
    { kind: "item", price: -1 },
    { kind: "item", price: "1" },
    { kind: "item", price: 1.005 },
    { kind: "item", price: 1, note: "x" },
    range(),
    range({ from: 0, to: 5, price: 1 }),
    range({ from: 5, to: 4, price: 1 }),
    range({ from: 1.5, to: 4, price: 1 }),
    range({ from: 1, to: 5 }),
    range({ from: 1, to: 5, price: 1 }, { from: 5, to: 9, price: 2 }),
    range({ from: 6, to: 9, price: 1 }, { from: 1, to: 5, price: 2 }),
  ];

  for (const pricing of wrong) {
    const { error } = await user.db.rpc("set_offer_pricing", { p_offer_id: id, p_pricing: pricing as Pricing });
    expect(error?.code, JSON.stringify(pricing)).toBe("23514");
  }

  expect((await offerOf(user, vendor)).pricing).toBeNull();
});

test("only the vendor's creator and whoever added an offer change its price", async ({ createUser }) => {
  const [creator, ana, stranger] = [await createUser(), await createUser(), await createUser()];
  const vendor = await createVendor(creator);
  const added = await ana.db.rpc("add_vendor_offer", {
    p_vendor_id: vendor.id, p_offer: "Cake", p_pricing: { kind: "item", price: 30 }, p_type_id: null, p_proposed_type: "Food",
  });
  expect(added.error).toBeNull();
  const change = (user: TestUser, price: number) =>
    user.db.rpc("set_offer_pricing", { p_offer_id: added.data ?? "", p_pricing: { kind: "person", price } });
  const price = async () =>
    (await stranger.db.from("vendor_offers").select("pricing").eq("id", added.data ?? "").single()).data?.pricing;

  expect((await change(stranger, 1)).error?.code).toBe("42501");
  await stranger.db.from("vendor_offers").update({ pricing: null }).eq("id", added.data ?? "");
  expect(await price()).toEqual({ kind: "item", price: 30 });
  expect((await change(ana, 2)).error).toBeNull();
  expect(await price()).toEqual({ kind: "person", price: 2 });
  expect((await change(creator, 3)).error).toBeNull();
  expect(await price()).toEqual({ kind: "person", price: 3 });
});

test("a party keeps the price it was added with", async ({ page, user }) => {
  const vendor = await createVendor(user, { pricing: { kind: "person", price: 12 } });
  const event = await user.db.from("events").insert({ title: "Party", starts_at: "2027-01-01T10:00" }).select("id").single();
  await page.goto(`/events/${event.data?.id}/add`);
  await page.getByRole("searchbox", { name: "Search ideas" }).fill(vendor.name);
  await page.getByRole("button", { name: `Add Pizza from ${vendor.name}` }).click();
  await expect(page.getByText(`Added Pizza from ${vendor.name}`)).toBeVisible();

  const { id } = await offerOf(user, vendor);
  const changed = await user.db.rpc("set_offer_pricing", { p_offer_id: id, p_pricing: { kind: "person", price: 99 } });
  const items = await user.db.from("event_items").select("pricing, pricing_currency, quantity").eq("event_id", event.data?.id ?? "");

  expect(changed.error).toBeNull();
  expect(items.data).toEqual([{ pricing: { kind: "person", price: 12 }, pricing_currency: "MXN", quantity: 1 }]);
});
