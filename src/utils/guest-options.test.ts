import { describe, expect, it } from "vitest";
import type { Contact, ContactGroup } from "@/lib/contacts";
import { findGuests, MAX_GUEST_OPTIONS } from "./guest-options";

const contact = (id: string, name: string, phone = ""): Contact => ({
  id, name, phone, kind: "adult", email: "", fromGoogle: true,
});
const ana = contact("a", "Ana García", "+34 600 111 222");
const luis = contact("l", "Luis Pérez");
const family: ContactGroup = { id: "g", name: "Los Primos", members: [ana] };
const book = { contacts: [ana, luis], groups: [family] };
const idsFor = (search: string): ReadonlyArray<string> => findGuests(book, [], search).options.map(({ id }) => id);

describe("findGuests", () => {
  it.each(["", "   "])("offers nothing for the blank text %j", (search) => {
    expect(findGuests(book, [], search)).toEqual({ options: [], total: 0, newName: null });
  });

  it("finds contacts without accents or by phone, and groups by the name of a member", () => {
    expect(idsFor("perez")).toEqual(["l"]);
    expect(idsFor("600111")).toEqual(["a"]);
    expect(idsFor("garcia")).toEqual(["g", "a"]);
  });

  it("only offers a new contact when nobody matches", () => {
    expect(findGuests(book, [], " Marta ").newName).toBe("Marta");
    expect(findGuests(book, [], "Ana").newName).toBeNull();
  });

  it("puts who is already invited last, and doesn't offer to create them again", () => {
    const { options, newName } = findGuests(book, ["g"], "ana");

    expect(options).toMatchObject([
      { id: "a", isInvited: false, coveredBy: "Los Primos" },
      { id: "g", isInvited: true },
    ]);
    expect(findGuests(book, ["l"], "luis")).toMatchObject({ options: [{ id: "l", isInvited: true }], newName: null });
    expect(newName).toBeNull();
  });

  it("takes a group as invited once each of its members is", () => {
    const pair: ContactGroup = { id: "p", name: "Pair", members: [ana, luis] };
    const empty: ContactGroup = { id: "e", name: "Pair without members", members: [] };
    const invitedGroups = (ids: ReadonlyArray<string>): ReadonlyArray<string> =>
      findGuests({ contacts: [], groups: [pair, empty] }, ids, "pair").options.filter((o) => o.isInvited).map(({ id }) => id);

    expect(invitedGroups(["a"])).toEqual([]);
    expect(invitedGroups(["a", "l"])).toEqual(["p"]);
  });

  it("limits how many are shown and counts all of them", () => {
    const contacts = Array.from({ length: 20 }, (_, i) => contact(`${i}`, `Person ${i}`));

    const { options, total } = findGuests({ contacts, groups: [] }, [], "person");

    expect(options).toHaveLength(MAX_GUEST_OPTIONS);
    expect(total).toBe(20);
  });
});
