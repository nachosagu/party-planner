import { loadAddressBook } from "../src/lib/contacts";
import { saveGoogleContacts } from "../src/lib/save-google-contacts";
import { expect, test } from "./fixtures";

const ana = { google_id: "people/c1", name: "Ana", phone: "1", email: "" };

test("importing again updates details without duplicates and keeps who is a kid", async ({ user }) => {
  await saveGoogleContacts(user.db, [ana]);
  await user.db.from("contacts").update({ kind: "child" }).eq("google_id", ana.google_id);

  await saveGoogleContacts(user.db, [{ ...ana, phone: "2" }, { ...ana, google_id: "people/c2", name: "Luis" }]);

  const { data } = await user.db.from("contacts").select("name, phone, kind").order("name");
  expect(data).toEqual([
    { name: "Ana", phone: "2", kind: "child" },
    { name: "Luis", phone: "1", kind: "adult" },
  ]);
});

test("loads every contact of a large address book", async ({ user }) => {
  const many = Array.from({ length: 2100 }, (_, i) => ({ ...ana, google_id: `people/${i}`, name: `Person ${i}` }));

  await saveGoogleContacts(user.db, many);
  const { contacts } = await loadAddressBook(user.db);

  expect(new Set(contacts.map((c) => c.id)).size).toBe(2100);
});

test("editing a group replaces its members and keeps removed people as contacts", async ({ user }) => {
  const save = (id: string | null, contactIds: string[], names: string[]) =>
    user.db.rpc("save_contact_group", {
      p_id: id, p_name: "Family", p_contact_ids: contactIds, p_new_members: names.map((name) => ({ name, kind: "child" })),
    });
  const created = await save(null, [], ["Leo", "Sofi"]);
  const leo = (await loadAddressBook(user.db)).contacts.find((c) => c.name === "Leo");

  await save(created.data, [leo?.id ?? ""], ["Mia"]);

  const { contacts, groups } = await loadAddressBook(user.db);
  expect(groups.map((g) => g.members.map((m) => m.name))).toEqual([["Leo", "Mia"]]);
  expect(contacts.map((c) => c.name)).toEqual(["Leo", "Mia", "Sofi"]);
  expect((await save(created.data, [], [])).error?.message).toContain("between 1 and 20");
});

test("another account cannot see, group or invite someone else's contacts", async ({ createUser }) => {
  const [owner, stranger] = await Promise.all([createUser(), createUser()]);
  const contact = await owner.db.from("contacts").insert({ name: "Ana" }).select("id").single();
  const contactId = contact.data?.id ?? "";
  const event = await stranger.db.from("events").insert({ title: "Party", starts_at: "2027-01-01T10:00" }).select("id").single();

  const seen = await stranger.db.from("contacts").select("id");
  const grouped = await stranger.db.rpc("save_contact_group", {
    p_id: null, p_name: "Mine", p_contact_ids: [contactId], p_new_members: [],
  });
  await stranger.db.rpc("invite_contacts", { p_event_id: event.data?.id ?? "", p_group_ids: [], p_contact_ids: [contactId] });
  const direct = await stranger.db.from("guests").insert({ event_id: event.data?.id ?? "", name: "Ana", contact_id: contactId });
  const guests = await stranger.db.from("guests").select("id");

  expect(contactId).not.toBe("");
  expect(seen.data).toEqual([]);
  expect(grouped.error).not.toBeNull();
  expect(direct.error).not.toBeNull();
  expect(guests.data).toEqual([]);
});
