import { expect, test, type TestUser } from "./fixtures";

async function createParty(user: TestUser): Promise<string> {
  const event = await user.db.from("events").insert({ title: "Party", starts_at: "2027-01-01T10:00" }).select("id").single();
  expect(event.error).toBeNull();
  return event.data?.id ?? "";
}

const add = (user: TestUser, eventId: string, category: string, name = "Rosa") =>
  user.db.rpc("add_item_from_category", {
    p_event_id: eventId, p_name: name, p_contact: "", p_type_id: null, p_proposed_type: category,
  });

const pending = async (user: TestUser): Promise<ReadonlyArray<string>> =>
  ((await user.db.rpc("my_item_proposals")).data ?? []).map(({ name }) => name);

async function proposalNamed(moderator: TestUser, name: string) {
  const { data, error } = await moderator.db.rpc("list_type_proposals");
  expect(error).toBeNull();
  return data?.find((proposal) => proposal.name === name);
}

test("only the party's planners add to it and see its proposed categories", async ({ newTypeName, createUser }) => {
  const [owner, friend, stranger] = [await createUser(), await createUser(), await createUser()];
  const category = newTypeName();
  const party = await createParty(owner);
  const event = await owner.db.from("events").select("collaborator_token").eq("id", party).single();
  await friend.db.rpc("join_event", { p_token: event.data?.collaborator_token ?? "", p_name: "Ben" });

  const added = await add(owner, party, category);
  const refused = await add(stranger, party, category, "Mine");

  expect(added.data).toBe(true);
  expect(refused.error?.code).toBe("42501");
  expect(await pending(friend)).toEqual([category]);
  expect(await pending(stranger)).toEqual([]);
});

test("adds an idea without a vendor", async ({ newTypeName, createUser }) => {
  const owner = await createUser();
  const party = await createParty(owner);

  await add(owner, party, newTypeName(), " Karaoke ");

  const items = await owner.db.from("event_items").select("name, vendor_name, vendor_contact").eq("event_id", party);
  expect(items.data).toEqual([{ name: "Karaoke", vendor_name: "", vendor_contact: "" }]);
});

test("needs a category and a name", async ({ createUser }) => {
  const owner = await createUser();
  const party = await createParty(owner);

  const [noCategory, noName] = [await add(owner, party, "  "), await add(owner, party, "Food", "  ")];

  expect(noCategory.error?.code).toBe("23514");
  expect(noName.error?.code).toBe("23514");
});

test("nobody can set the proposal of an item directly", async ({ newTypeName, createUser }) => {
  const owner = await createUser();
  const party = await createParty(owner);
  await add(owner, party, newTypeName());
  const item = await owner.db.from("event_items").select("id, proposal_id").eq("event_id", party).single();

  const inserted = await owner.db
    .from("event_items")
    .insert({ event_id: party, name: "Other", proposal_id: item.data?.proposal_id ?? null });
  const updated = await owner.db.from("event_items").update({ proposal_id: null }).eq("id", item.data?.id ?? "");

  expect(item.data?.proposal_id).not.toBeNull();
  expect([inserted.error?.code, updated.error?.code]).toEqual(["42501", "42501"]);
});

test("counts people and vendors from parties and from the catalogue together", async ({ newTypeName, createUser, makeModerator }) => {
  const [ana, ben, moderator] = [await createUser(), await createUser(), await createUser()];
  await makeModerator(moderator);
  const category = newTypeName();
  await add(ana, await createParty(ana), category, "Rosa");
  await add(ben, await createParty(ben), category.toUpperCase(), "Lily");
  const vendor = await ana.db.rpc("create_vendor", {
    p_source: "community", p_name: `Luigi ${crypto.randomUUID().slice(0, 8)}`, p_city: "Madrid", p_phone: "", p_email: "",
    p_currency: "MXN", p_offer: "Roses", p_pricing: null, p_type_id: null, p_proposed_type: category,
  });
  expect(vendor.error).toBeNull();

  expect(await proposalNamed(moderator, category)).toMatchObject({ status: "pending", people: 2, vendors: 3 });
});

test("merges into a category that already has that vendor", async ({ newTypeName, createUser, makeModerator }) => {
  const [owner, moderator] = [await createUser(), await createUser()];
  await makeModerator(moderator);
  const category = newTypeName("Comidas");
  const party = await createParty(owner);
  const food = await owner.db.from("vendor_types").select("id").eq("name_en", "Food").single();
  await add(owner, party, "comida");
  await add(owner, party, category);

  const merged = await moderator.db.rpc("merge_type_proposal", {
    p_proposal_id: (await proposalNamed(moderator, category))?.id ?? "", p_type_id: food.data?.id ?? "",
  });
  const again = await add(owner, party, category, "ROSA");
  const items = await owner.db.from("event_items").select("type_id").eq("event_id", party);

  expect(merged.error).toBeNull();
  expect(again.data).toBe(false);
  expect(items.data).toEqual([{ type_id: food.data?.id }, { type_id: food.data?.id }]);
});
