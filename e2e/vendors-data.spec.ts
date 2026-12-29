import { createVendor, expect, test, type TestUser, type TestVendor } from "./fixtures";

const recommend = async (from: TestUser, vendor: TestVendor): Promise<string> => {
  const { data, error } = await from.db.rpc("recommend_vendor", { p_vendor_id: vendor.id });
  expect(error).toBeNull();
  return String(data);
};
const open = (as: TestUser, token: string) => as.db.rpc("open_recommendation", { p_token: token });
const countFor = async (as: TestUser, vendor: TestVendor): Promise<number | undefined> =>
  (await as.db.from("vendors").select("recommendations").eq("id", vendor.id).single()).data?.recommendations;

test("another account sees a vendor but cannot change it", async ({ createUser }) => {
  const [creator, stranger] = [await createUser(), await createUser()];
  const vendor = await createVendor(creator);

  const seen = await stranger.db.from("vendors").select("name").eq("id", vendor.id);
  await stranger.db.from("vendors").update({ name: "Mine" }).eq("id", vendor.id);
  await stranger.db.from("vendors").delete().eq("id", vendor.id);
  const offered = await stranger.db.from("vendor_offers").insert({ vendor_id: vendor.id, name: "Fake" });
  await stranger.db.from("vendor_offers").delete().eq("vendor_id", vendor.id);
  const left = await creator.db.from("vendors").select("name").eq("id", vendor.id);
  const offers = await creator.db.from("vendor_offers").select("name").eq("vendor_id", vendor.id);

  expect(seen.data).toEqual([{ name: vendor.name }]);
  expect(offered.error).not.toBeNull();
  expect(left.data).toEqual([{ name: vendor.name }]);
  expect(offers.data).toEqual([{ name: "Pizza" }]);
});

test("nobody can promote a vendor, change its count, or see who created it", async ({ createUser }) => {
  const creator = await createUser();
  const vendor = await createVendor(creator);

  const promoted = await creator.db.from("vendors").update({ promoted_until: "2999-01-01T00:00:00Z" }).eq("id", vendor.id);
  const counted = await creator.db.from("vendors").update({ recommendations: 99 }).eq("id", vendor.id);
  const bornPromoted = await creator.db
    .from("vendors")
    .insert({ name: "Paid", city: "Madrid", promoted_until: "2999-01-01T00:00:00Z" });
  const creators = await creator.db.from("vendors").select("created_by").eq("id", vendor.id);
  const left = await creator.db.from("vendors").select("promoted_until, recommendations").eq("id", vendor.id);

  for (const { error } of [promoted, counted, bornPromoted, creators]) expect(error?.code).toBe("42501");
  expect(left.data).toEqual([{ promoted_until: null, recommendations: 0 }]);
});

test("counts each pair of people once per vendor", async ({ createUser }) => {
  const [creator, ana, ben] = [await createUser(), await createUser(), await createUser()];
  const vendor = await createVendor(creator);
  const token = await recommend(creator, vendor);

  await open(creator, token);
  expect(await countFor(creator, vendor), "opened by its sender").toBe(0);
  await open(ana, token);
  await open(ana, await recommend(creator, vendor));
  expect(await countFor(creator, vendor), "opened twice by Ana").toBe(1);
  await open(ben, token);
  expect(await countFor(creator, vendor), "opened by Ben too").toBe(2);
  await open(ben, await recommend(ana, vendor));
  expect(await countFor(creator, vendor), "also recommended by Ana").toBe(3);
});

test("a store recommending itself does not count", async ({ createUser }) => {
  const [store, friend] = [await createUser(), await createUser()];
  const vendor = await createVendor(store, { source: "store" });

  const { data: token } = await store.db.rpc("recommend_vendor", { p_vendor_id: vendor.id });
  if (token) await open(friend, token);

  expect(await countFor(friend, vendor)).toBe(0);
});

test("only signed-in people can search the catalogue", async ({ playwright, baseURL, user, page }) => {
  const vendor = await createVendor(user);
  const signedOut = await playwright.request.newContext({ baseURL: baseURL ?? "" });

  const refused = await signedOut.get("/api/vendors", { params: { q: vendor.name } });
  const found = await page.request.get("/api/vendors", { params: { q: vendor.name } });
  await signedOut.dispose();

  expect(refused.status()).toBe(401);
  expect(found.status()).toBe(200);
  expect(await found.json()).toMatchObject({ ideas: [{ vendorId: vendor.id, vendorName: vendor.name, name: "Pizza" }] });
});

test("only the party owner's own items can carry a vendor", async ({ createUser }) => {
  const [owner, stranger] = [await createUser(), await createUser()];
  const vendor = await createVendor(stranger);
  const event = await owner.db.from("events").insert({ title: "Party", starts_at: "2027-01-01T10:00" }).select("id").single();
  const item = { event_id: event.data?.id ?? "", name: "Pizza", vendor_id: vendor.id } as const;

  const refused = await stranger.db.from("event_items").insert(item);
  const added = await owner.db.from("event_items").insert(item);
  const repeated = await owner.db.from("event_items").insert(item);

  expect(refused.error?.code).toBe("42501");
  expect(added.error).toBeNull();
  expect(repeated.error?.code).toBe("23505");
});
