import type { VendorField } from "../src/lib/database.types";
import { createVendor, expect, test, type TestUser, type TestVendor } from "./fixtures";

const save = (user: TestUser, vendor: TestVendor, p_field: VendorField, p_value: string) =>
  user.db.rpc("save_vendor_detail", { p_vendor_id: vendor.id, p_field, p_value });
const phoneOf = async (user: TestUser, vendor: TestVendor): Promise<string | undefined> =>
  (await user.db.from("vendors").select("phone").eq("id", vendor.id).single()).data?.phone;

test("fills a gap once, and turns everything after it into a suggestion", async ({ createUser }) => {
  const [creator, ana, ben] = [await createUser(), await createUser(), await createUser()];
  const vendor = await createVendor(creator);

  // Both at once: only one can win.
  const both = await Promise.all([save(ana, vendor, "phone", "600 111 111"), save(ben, vendor, "phone", "600 222 222")]);
  const winner = both[0].data === "applied" ? "600 111 111" : "600 222 222";

  expect(both.map(({ data }) => data).toSorted()).toEqual(["applied", "pending"]);
  expect(await phoneOf(ana, vendor)).toBe(winner);
  expect((await save(ana, vendor, "phone", "")).error).not.toBeNull();
  expect(await phoneOf(ana, vendor)).toBe(winner);
  expect((await save(creator, vendor, "phone", "600 333 333")).data).toBe("applied");
  expect(await phoneOf(ana, vendor)).toBe("600 333 333");
});

test("nobody can skip the rules, or see who added what", async ({ createUser }) => {
  const [creator, ana] = [await createUser(), await createUser()];
  const vendor = await createVendor(creator);
  await save(creator, vendor, "phone", "600 111 111");
  await save(ana, vendor, "phone", "600 222 222");

  const refused = [
    await ana.db.from("vendors").update({ phone: "1" }).eq("id", vendor.id),
    await creator.db.from("vendors").update({ phone: "1" }).eq("id", vendor.id),
    await ana.db.from("vendor_changes").select("id"),
    await ana.db.from("vendor_offers").select("added_by"),
    await ana.db.rpc("list_vendor_changes"),
    await ana.db.rpc("decide_vendor_change", { p_change_id: crypto.randomUUID(), p_accept: true }),
    await ana.db.rpc("undo_vendor_change", { p_change_id: crypto.randomUUID() }),
  ];

  expect(refused.map(({ error }) => error?.code)).toEqual(refused.map(() => "42501"));
  expect(await phoneOf(ana, vendor)).toBe("600 111 111");
});

test("refuses links that are not web pages", async ({ createUser }) => {
  const creator = await createUser();
  const vendor = await createVendor(creator);

  const script = await save(creator, vendor, "website", "javascript:alert(1)");

  expect(script.error?.code).toBe("23514");
});

test("a rejected suggestion changes nothing", async ({ createUser, makeModerator }) => {
  const [creator, ana, moderator] = [await createUser(), await createUser(), await createUser()];
  await makeModerator(moderator);
  const vendor = await createVendor(creator);
  await save(creator, vendor, "phone", "600 111 111");
  await save(ana, vendor, "phone", "600 222 222");
  const { data } = await moderator.db.rpc("list_vendor_changes");
  const change = data?.find(({ vendor_id, status }) => vendor_id === vendor.id && status === "pending");

  const rejected = await moderator.db.rpc("decide_vendor_change", { p_change_id: change?.id ?? "", p_accept: false });

  expect(rejected.error).toBeNull();
  expect(await phoneOf(ana, vendor)).toBe("600 111 111");
});

test("a type proposed for someone else's vendor counts for who proposed it", async ({ createUser, makeModerator, newTypeName }) => {
  const [creator, ana, ben, moderator] = [await createUser(), await createUser(), await createUser(), await createUser()];
  await makeModerator(moderator);
  const vendor = await createVendor(creator);
  const name = newTypeName();
  for (const [user, offer] of [[ana, "Album"], [ben, "Video"]] as const) {
    const added = await user.db.rpc("add_vendor_offer", {
      p_vendor_id: vendor.id, p_offer: offer, p_price_from: null, p_type_id: null, p_proposed_type: name,
    });
    expect(added.error).toBeNull();
  }

  const { data } = await moderator.db.rpc("list_type_proposals");

  expect(data?.find((proposal) => proposal.name === name)).toMatchObject({ people: 2, vendors: 1 });
});
