import { loadAddressBook } from "../src/lib/contacts";
import { expect, test, type TestUser } from "./fixtures";

async function createParty({ db }: TestUser): Promise<string> {
  const event = await db.from("events").insert({ title: "Party", starts_at: "2027-01-01T10:00" }).select("id").single();
  if (event.error) throw event.error;
  return event.data.id;
}

async function addGuests({ db }: TestUser, event_id: string, names: ReadonlyArray<string>): Promise<string[]> {
  const { data, error } = await db.from("guests").insert(names.map((name) => ({ event_id, name }))).select("id");
  if (error) throw error;
  return data.map(({ id }) => id);
}

const group = ({ db }: TestUser, p_event_id: string, p_guest_ids: string[], p_name = "Family") =>
  db.rpc("group_guests", { p_event_id, p_name, p_guest_ids });

test("grouping keeps invitations and doesn't save the same contact twice", async ({ user }) => {
  const party = await createParty(user);
  const ids = await addGuests(user, party, ["Ana", "Luis"]);
  const read = () => user.db.from("guests").select("id, invite_token, status, party_size, group_id").order("id");
  const before = await read();

  expect((await group(user, party, ids, " Family ")).error).toBeNull();
  expect((await group(user, party, ids, "Friends")).error).toBeNull();

  expect((await read()).data).toEqual(before.data);
  const { contacts, groups } = await loadAddressBook(user.db);
  expect(contacts.map(({ name }) => name)).toEqual(["Ana", "Luis"]);
  expect(groups.map(({ name, members }) => [name, members.length])).toEqual([["Family", 2], ["Friends", 2]]);
});

test("a group that can't be saved leaves nothing behind", async ({ user }) => {
  const party = await createParty(user);
  const ids = await addGuests(user, party, Array.from({ length: 21 }, (_, i) => `Guest ${i}`));

  expect((await group(user, party, ids)).error?.message).toContain("between 1 and 20");
  expect((await group(user, party, ids.slice(0, 2), " ")).error).not.toBeNull();

  expect(await loadAddressBook(user.db)).toEqual({ contacts: [], groups: [] });
  expect((await user.db.from("guests").select("id").not("contact_id", "is", null)).data).toEqual([]);
});

test("only groups guests of that party", async ({ user, createUser }) => {
  const stranger = await createUser();
  const [party, other, foreign] = [await createParty(user), await createParty(user), await createParty(stranger)];
  const [mine, elsewhere, theirs] = [
    await addGuests(user, party, ["Ana"]),
    await addGuests(user, other, ["Luis"]),
    await addGuests(stranger, foreign, ["Marta"]),
  ];

  expect((await group(user, foreign, theirs)).error?.message).toContain("Party not found");
  expect((await group(user, party, [...mine, ...elsewhere])).error?.message).toContain("Guest not found");
  expect((await group(user, party, [...mine, ...theirs])).error?.message).toContain("Guest not found");
  expect((await loadAddressBook(user.db)).contacts).toEqual([]);
});

test("rejects whole groups and guests from another planner's contacts", async ({ user, createUser }) => {
  const helper = await createUser();
  const party = await createParty(user);
  const event = await user.db.from("events").select("collaborator_token").eq("id", party).single();
  const joined = await helper.db.rpc("join_event", { p_token: event.data?.collaborator_token ?? "", p_name: "Helper" });
  expect(joined.error).toBeNull();
  const contact = await helper.db.from("contacts").insert({ name: "Ana" }).select("id").single();
  const family = await user.db.rpc("save_contact_group", {
    p_id: null, p_name: "Family", p_contact_ids: [], p_new_members: [{ name: "Leo", kind: "child" }],
  });
  const theirs = await helper.db.from("guests").insert({ event_id: party, name: "Ana", contact_id: contact.data?.id ?? "" }).select("id").single();
  const whole = await user.db.from("guests").insert({ event_id: party, name: "Family", group_id: family.data }).select("id").single();
  expect(theirs.error ?? whole.error).toBeNull();

  expect((await group(user, party, [theirs.data?.id ?? ""])).error?.message).toContain("another planner");
  expect((await group(user, party, [whole.data?.id ?? ""])).error?.message).toContain("already a group");
  expect((await group(helper, party, [theirs.data?.id ?? ""])).error).toBeNull();
});
