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
  const saved = async () => (await owner.db.from("agreed_items").select("description, price, deposit").eq("id", id)).data;

  expect((await stranger.db.from("agreed_items").select("id").eq("id", id)).data).toEqual([]);
  expect((await stranger.db.from("agreed_items").insert(tacos(party))).error?.code).toBe("42501");
  await stranger.db.from("agreed_items").update({ price: 1 }).eq("id", id);
  await stranger.db.from("agreed_items").delete().eq("id", id);
  expect(await saved()).toEqual([{ description: "Tacos", price: 4000, deposit: 0 }]);

  const edited = { description: "Tables", price: 800, deposit: 500 };
  expect((await ana.db.from("agreed_items").update(edited).eq("id", id)).error).toBeNull();
  expect(await saved()).toEqual([edited]);
  expect((await ana.db.from("agreed_items").delete().eq("id", id)).error).toBeNull();
  expect(await saved()).toEqual([]);
});

test("refuses agreed items that make no sense", async ({ createUser }) => {
  const user = await createUser();
  const party = await createParty(user);
  const wrong = [{ price: -1 }, { deposit: -1 }, { description: "" }, { description: " " }, { description: "x".repeat(201) }];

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
