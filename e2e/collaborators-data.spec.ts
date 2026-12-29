import { expect, test, type TestUser } from "./fixtures";

interface Party {
  readonly id: string;
  readonly token: string;
}

async function createParty(owner: TestUser): Promise<Party> {
  const { data, error } = await owner.db
    .from("events")
    .insert({ title: "Party", starts_at: "2027-01-01T10:00" })
    .select("id, collaborator_token")
    .single();
  expect(error).toBeNull();
  return { id: data?.id ?? "", token: data?.collaborator_token ?? "" };
}

const join = (as: TestUser, token: string, name = "Marta") => as.db.rpc("join_event", { p_token: token, p_name: name });
const userId = async (user: TestUser): Promise<string> => (await user.db.auth.getUser()).data.user?.id ?? "";

test("a stranger sees nothing of a party and cannot add themselves", async ({ createUser }) => {
  const [owner, stranger] = [await createUser(), await createUser()];
  const party = await createParty(owner);

  const events = await stranger.db.from("events").select("id");
  const people = await stranger.db.from("event_collaborators").select("user_id");
  const added = await stranger.db
    .from("event_collaborators")
    .insert({ event_id: party.id, user_id: await userId(stranger), name: "Me" });
  const wrong = await join(stranger, crypto.randomUUID());

  expect(events.data).toEqual([]);
  expect(people.data).toEqual([]);
  expect(added.error?.code).toBe("42501");
  expect(wrong.error).not.toBeNull();
});

test("joining twice adds one person, and the owner is never a collaborator", async ({ createUser }) => {
  const [owner, friend] = [await createUser(), await createUser()];
  const party = await createParty(owner);

  const joined = [await join(friend, party.token), await join(friend, party.token), await join(owner, party.token, "Ana")];
  const people = await owner.db.from("event_collaborators").select("name");

  expect(joined.map(({ data }) => data)).toEqual([party.id, party.id, party.id]);
  expect(people.data).toEqual([{ name: "Marta" }]);
});

test("a collaborator can edit the party and all its lists", async ({ createUser }) => {
  const [owner, friend] = [await createUser(), await createUser()];
  const party = await createParty(owner);
  await join(friend, party.token);
  const inParty = { event_id: party.id };

  const results = [
    await friend.db.from("events").update({ title: "Better party", budget: 50, step: "planning" }).eq("id", party.id),
    await friend.db.from("event_items").insert({ ...inParty, name: "Pizza" }),
    await friend.db.from("tasks").insert({ ...inParty, title: "Buy ice" }),
    await friend.db.from("expenses").insert({ ...inParty, label: "Hall" }),
    await friend.db.from("guests").insert({ ...inParty, name: "Leo" }),
  ];
  await friend.db.from("tasks").update({ done: true }).eq("event_id", party.id);
  await friend.db.from("expenses").delete().eq("event_id", party.id);

  for (const { error } of results) expect(error).toBeNull();
  expect((await owner.db.from("events").select("title, budget, step")).data).toEqual([
    { title: "Better party", budget: 50, step: "planning" },
  ]);
  expect((await owner.db.from("event_items").select("name")).data).toEqual([{ name: "Pizza" }]);
  expect((await owner.db.from("tasks").select("title, done")).data).toEqual([{ title: "Buy ice", done: true }]);
  expect((await owner.db.from("expenses").select("label")).data).toEqual([]);
  expect((await owner.db.from("guests").select("name")).data).toEqual([{ name: "Leo" }]);
});

test("both invite from their own contacts, which stay private", async ({ createUser }) => {
  const [owner, friend] = [await createUser(), await createUser()];
  const party = await createParty(owner);
  await join(friend, party.token);
  const ana = await owner.db.from("contacts").insert({ name: "Ana" }).select("id").single();
  const ben = await friend.db.from("contacts").insert({ name: "Ben" }).select("id").single();
  const invite = (as: TestUser, contactId: string | undefined) =>
    as.db.rpc("invite_contacts", { p_event_id: party.id, p_group_ids: [], p_contact_ids: [contactId ?? ""] });

  const invited = [await invite(owner, ana.data?.id), await invite(friend, ben.data?.id)];
  const replied = await friend.db.from("guests").update({ status: "yes" }).eq("name", "Ana");
  const repliedByOwner = await owner.db.from("guests").update({ status: "no" }).eq("name", "Ben");

  for (const { error } of [...invited, replied, repliedByOwner]) expect(error).toBeNull();
  expect((await owner.db.from("guests").select("name, status").order("name")).data).toEqual([
    { name: "Ana", status: "yes" },
    { name: "Ben", status: "no" },
  ]);
  expect((await friend.db.from("contacts").select("name")).data).toEqual([{ name: "Ben" }]);
  const stolen = await friend.db.from("guests").insert({ event_id: party.id, name: "Ana", contact_id: ana.data?.id ?? "" });
  expect(stolen.error).not.toBeNull();
});

test("a collaborator cannot delete the party, take it over or remove others", async ({ createUser }) => {
  const [owner, friend, other] = [await createUser(), await createUser(), await createUser()];
  const party = await createParty(owner);
  await join(friend, party.token);
  await join(other, party.token, "Luis");
  const otherId = await userId(other);

  await friend.db.from("events").delete().eq("id", party.id);
  const taken = await friend.db.from("events").update({ owner_id: await userId(friend) }).eq("id", party.id);
  const token = await friend.db.from("events").update({ collaborator_token: crypto.randomUUID() }).eq("id", party.id);
  const removed = await friend.db.rpc("remove_collaborator", { p_event_id: party.id, p_user_id: otherId });
  await friend.db.from("event_collaborators").delete().eq("user_id", otherId);

  for (const { error } of [taken, token]) expect(error?.code).toBe("42501");
  expect(removed.error).not.toBeNull();
  expect((await owner.db.from("events").select("id")).data).toEqual([{ id: party.id }]);
  expect((await owner.db.from("event_collaborators").select("name").order("name")).data).toEqual([
    { name: "Luis" },
    { name: "Marta" },
  ]);
});

test("removing someone ends their access and replaces the link", async ({ createUser }) => {
  const [owner, friend] = [await createUser(), await createUser()];
  const party = await createParty(owner);
  await join(friend, party.token);
  await owner.db.from("tasks").insert({ event_id: party.id, title: "Secret" });

  const removed = await owner.db.rpc("remove_collaborator", { p_event_id: party.id, p_user_id: await userId(friend) });

  expect(removed.error).toBeNull();
  expect((await friend.db.from("events").select("id")).data).toEqual([]);
  expect((await friend.db.from("tasks").select("id")).data).toEqual([]);
  expect((await join(friend, party.token)).error).not.toBeNull();
});

test("a party has at most 20 collaborators", async ({ createUser, fillCollaborators }) => {
  const [owner, friend] = [await createUser(), await createUser()];
  const party = await createParty(owner);
  await fillCollaborators(party.id, 20);

  expect((await join(friend, party.token)).error?.message).toContain("at most 20");
});
