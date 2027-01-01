import { loadAddressBook } from "../src/lib/contacts";
import { expect, test, type TestUser } from "./fixtures";

async function createParty({ db }: TestUser): Promise<string> {
  const event = await db.from("events").insert({ title: "Party", starts_at: "2027-01-01T10:00" }).select("id").single();
  if (event.error) throw event.error;
  return event.data.id;
}

async function createGroup({ db }: TestUser): Promise<string> {
  const group = await db.rpc("save_contact_group", {
    p_id: null, p_name: "Family", p_contact_ids: [],
    p_new_members: [{ name: "Ana", kind: "adult" }, { name: "Luis", kind: "adult" }],
  });
  if (group.error) throw group.error;
  return group.data;
}

/** Saves the group with its members plus Leo. */
async function addLeo({ db }: TestUser, p_event_id: string, p_group_id: string, p_name = " Garcías ") {
  const members = await db.from("contact_group_members").select("contact_id").eq("group_id", p_group_id);
  return db.rpc("save_guest_group", {
    p_event_id, p_group_id, p_name,
    p_contact_ids: (members.data ?? []).map(({ contact_id }) => contact_id),
    p_new_members: [{ name: "Leo", kind: "child" }],
  });
}

test("updates a shared invitation only in this party, and keeps the number in a reply", async ({ user }) => {
  const [pending, replied, other, group_id] = [await createParty(user), await createParty(user), await createParty(user), await createGroup(user)];
  const shared = { name: "Family", group_id, party_size: 2 };
  const added = await user.db.from("guests").insert([
    { ...shared, event_id: pending, status: "pending" },
    { ...shared, event_id: replied, status: "yes", party_size: 1 },
    { ...shared, event_id: other, status: "pending" },
  ]);
  expect(added.error).toBeNull();
  const read = async (id: string) => (await user.db.from("guests").select("name, party_size").eq("event_id", id)).data;

  expect((await addLeo(user, pending, group_id)).error).toBeNull();

  expect(await read(pending)).toEqual([{ name: "Garcías", party_size: 3 }]);
  expect(await read(replied)).toEqual([{ name: "Family", party_size: 1 }]);
  expect(await read(other)).toEqual([{ name: "Family", party_size: 2 }]);

  expect((await addLeo(user, replied, group_id)).error).toBeNull();
  expect(await read(replied)).toEqual([{ name: "Garcías", party_size: 1 }]);
});

test("invites who joins the group, but not members who weren't invited before", async ({ user }) => {
  const [event_id, group_id] = [await createParty(user), await createGroup(user)];
  const { contacts } = await loadAddressBook(user.db);
  const ana = contacts.find(({ name }) => name === "Ana");
  expect((await user.db.from("guests").insert({ event_id, name: "Ana", contact_id: ana?.id ?? "" })).error).toBeNull();

  expect((await addLeo(user, event_id, group_id)).error).toBeNull();

  const { data } = await user.db.from("guests").select("name").order("name");
  expect(data).toEqual([{ name: "Ana" }, { name: "Leo" }]);
});

test("rejects other people's parties and groups, and saves nothing when it fails", async ({ user, createUser }) => {
  const stranger = await createUser();
  const [party, group_id, foreignParty, foreignGroup] = [
    await createParty(user), await createGroup(user), await createParty(stranger), await createGroup(stranger),
  ];

  expect((await addLeo(user, foreignParty, group_id)).error?.message).toContain("Party not found");
  expect((await addLeo(user, party, foreignGroup)).error?.message).toContain("Group not found");
  expect((await addLeo(user, party, group_id, " ")).error).not.toBeNull();

  const { contacts, groups } = await loadAddressBook(user.db);
  expect(contacts.map(({ name }) => name)).toEqual(["Ana", "Luis"]);
  expect(groups.map(({ name, members }) => [name, members.length])).toEqual([["Family", 2]]);
  expect((await user.db.from("guests").select("id")).data).toEqual([]);
});
