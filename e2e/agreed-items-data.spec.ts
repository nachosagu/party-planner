import type { AgreedItemRow } from "../src/lib/database.types";
import type { ItemPricing } from "../src/utils/item-pricing";
import { expect, test, type TestUser } from "./fixtures";

interface Party {
  readonly eventId: string;
  readonly itemId: string;
}

async function createParty(user: TestUser): Promise<Party> {
  const event = await user.db.from("events").insert({ title: "Party", starts_at: "2027-01-01T10:00" }).select("id").single();
  if (event.error) throw event.error;
  const item = await user.db.from("event_items").insert({ event_id: event.data.id, name: "Catering" }).select("id").single();
  if (item.error) throw item.error;
  return { eventId: event.data.id, itemId: item.data.id };
}

const tacos = ({ eventId, itemId }: Party) => ({ event_id: eventId, item_id: itemId, description: "Tacos", price: 4000 });

async function agree(user: TestUser, party: Party): Promise<string> {
  const { data, error } = await user.db.from("agreed_items").insert(tacos(party)).select("id").single();
  if (error) throw error;
  return data.id;
}

test("only the party's planners reach what was agreed", async ({ createUser }) => {
  const [owner, ana, stranger] = [await createUser(), await createUser(), await createUser()];
  const party = await createParty(owner);
  const { data } = await owner.db.from("events").select("collaborator_token").eq("id", party.eventId).single();
  await ana.db.rpc("join_event", { p_token: data?.collaborator_token ?? "", p_name: "Ana" });
  const id = await agree(owner, party);
  const saved = async () => (await owner.db.from("agreed_items").select("description, price, deposit, quantity").eq("id", id)).data;

  expect((await stranger.db.from("agreed_items").select("id").eq("id", id)).data).toEqual([]);
  expect((await stranger.db.from("agreed_items").insert(tacos(party))).error?.code).toBe("42501");
  await stranger.db.from("agreed_items").update({ price: 1, quantity: 9 }).eq("id", id);
  await stranger.db.from("agreed_items").delete().eq("id", id);
  expect(await saved()).toEqual([{ description: "Tacos", price: 4000, deposit: 0, quantity: 1 }]);

  const edited = { description: "Tables", price: 800, deposit: 500, quantity: 4 };
  expect((await ana.db.from("agreed_items").update(edited).eq("id", id)).error).toBeNull();
  expect(await saved()).toEqual([edited]);
  expect((await ana.db.from("agreed_items").delete().eq("id", id)).error).toBeNull();
  expect(await saved()).toEqual([]);
});

test("refuses agreed items that make no sense", async ({ createUser }) => {
  const user = await createUser();
  const party = await createParty(user);
  const wrong = [{ quantity: 0 }, { quantity: 10000 }, { price: -1 }, { deposit: -1 }, { description: "" }, { description: " " }, { description: "x".repeat(201) }];

  for (const values of wrong) {
    const { error } = await user.db.from("agreed_items").insert({ ...tacos(party), ...values });
    expect(error?.code, JSON.stringify(values)).toBe("23514");
  }
});

test("an item can wait for its price", async ({ createUser }) => {
  const user = await createUser();
  const { eventId, itemId } = await createParty(user);

  const { data, error } = await user.db
    .from("agreed_items")
    .insert({ event_id: eventId, item_id: itemId, description: "Tacos" })
    .select("price, deposit")
    .single();

  expect(error).toBeNull();
  expect(data).toEqual({ price: null, deposit: 0 });
});

test("an agreed item belongs to an idea of the same party, and stays there", async ({ createUser }) => {
  const user = await createUser();
  const [party, other] = [await createParty(user), await createParty(user)];

  const mixed = await user.db.from("agreed_items").insert({ ...tacos(party), item_id: other.itemId });
  const id = await agree(user, party);
  const moved = await user.db.from("agreed_items").update({ item_id: other.itemId, event_id: other.eventId }).eq("id", id);

  expect(mixed.error?.code).toBe("23503");
  expect(moved.error?.code).toBe("42501");
});

test("removing an idea also removes what was agreed for it", async ({ createUser }) => {
  const user = await createUser();
  const party = await createParty(user);
  const id = await agree(user, party);

  expect((await user.db.from("event_items").delete().eq("id", party.itemId)).error).toBeNull();

  expect((await user.db.from("agreed_items").select("id").eq("id", id)).data).toEqual([]);
});

test("an item can cost something per adult and kid, or by group size", async ({ createUser }) => {
  const user = await createUser();
  const { eventId, itemId } = await createParty(user);
  const save = (values: Pick<Partial<AgreedItemRow>, "price" | "pricing">) =>
    user.db
      .from("agreed_items")
      .insert({ event_id: eventId, item_id: itemId, description: "Buffet", ...values })
      .select("pricing")
      .single();
  const right: ReadonlyArray<ItemPricing> = [
    { kind: "guest", adult: 120, kid: 60 },
    { kind: "guest", adult: 120.5, kid: null },
    { kind: "range", ranges: [{ from: 25, to: 50, price: 400 }] },
  ];
  const wrong: ReadonlyArray<unknown> = [
    { kind: "guest", adult: -1, kid: null },
    { kind: "guest", adult: 120, kid: "60" },
    { kind: "guest", adult: 120 },
    { kind: "guest", adult: 120, kid: null, extra: 1 },
    { kind: "range", ranges: [{ from: 25, to: 20, price: 400 }] },
    { kind: "item", price: 5 },
    {},
  ];

  for (const pricing of right) {
    const { data, error } = await save({ pricing });
    expect(error, JSON.stringify(pricing)).toBeNull();
    expect(data?.pricing).toEqual(pricing);
  }
  for (const pricing of wrong) {
    expect((await save({ pricing: pricing as ItemPricing })).error?.code, JSON.stringify(pricing)).toBe("23514");
  }
  // Only one of them can be its price.
  expect((await save({ price: 5, pricing: { kind: "guest", adult: 120, kid: null } })).error?.code).toBe("23514");
});

test("kids are part of the people expected", async ({ createUser }) => {
  const [user, stranger] = [await createUser(), await createUser()];
  const { eventId } = await createParty(user);
  const set = (by: TestUser, expected_guests: number | null, expected_kids: number) =>
    by.db.from("events").update({ expected_guests, expected_kids }).eq("id", eventId);

  expect((await set(user, 50, 10)).error).toBeNull();
  for (const [guests, kids] of [[5, 6], [null, 1], [5, -1]] as const) {
    expect((await set(user, guests, kids)).error?.code, `${kids} of ${guests}`).toBe("23514");
  }
  await set(stranger, 1, 0);

  const { data } = await user.db.from("events").select("expected_guests, expected_kids").eq("id", eventId).single();
  expect(data).toEqual({ expected_guests: 50, expected_kids: 10 });
});
