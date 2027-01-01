import { describe, expect, it } from "vitest";
import type { Contact } from "@/lib/contacts";
import { arrangeGuests, canBeGrouped, groupNamesOf } from "./guest-groups";

const ana: Contact = { id: "a", name: "Ana", phone: "", email: "", kind: "adult", fromGoogle: false };
const book = {
  contacts: [ana],
  groups: [
    { id: "g", name: "Family", members: [ana] },
    { id: "h", name: "Friends", members: [ana] },
    { id: "i", name: "Work", members: [] },
  ],
};

describe("canBeGrouped", () => {
  it.each([
    { who: "one of the user's contacts", guest: { contact_id: "a", group_id: null }, expected: true },
    { who: "someone who used the open link", guest: { contact_id: null, group_id: null }, expected: true },
    { who: "another planner's contact", guest: { contact_id: "z", group_id: null }, expected: false },
    { who: "a whole group", guest: { contact_id: null, group_id: "g" }, expected: false },
  ])("is $expected for $who", ({ guest, expected }) => {
    expect(canBeGrouped(guest, book)).toBe(expected);
  });
});

describe("groupNamesOf", () => {
  it("names every group the guest's contact belongs to", () => {
    expect(groupNamesOf({ contact_id: "a" }, book)).toEqual(["Family", "Friends"]);
  });

  it("names none for a guest who isn't a contact", () => {
    expect(groupNamesOf({ contact_id: null }, book)).toEqual([]);
  });
});

describe("arrangeGuests", () => {
  const person = (id: string): Contact => ({ ...ana, id, name: id });
  const group = (id: string, ...members: ReadonlyArray<string>) => ({ id, name: id, members: members.map(person) });
  const guest = (id: string, group_id: string | null = null) => ({ id: `guest-${id}`, contact_id: group_id ? null : id, group_id });
  /** For example ["Family: a, b", "c"]. */
  const arrange = (groups: ReadonlyArray<ReturnType<typeof group>>, guests: ReadonlyArray<ReturnType<typeof guest>>) =>
    arrangeGuests(guests, { groups }).map((row) => {
      if (row.kind === "guest") return row.guest.id;
      if (row.kind === "shared") return `${row.group.name} shared`;
      return `${row.group.name} (${row.invited}): ${row.guests.map(({ id }) => id).join(", ")}`;
    });

  it("puts members under their group, where the first of them was", () => {
    expect(arrange([group("Family", "a", "b", "c", "d")], [guest("x"), guest("a"), guest("y"), guest("b"), guest("c")])).toEqual([
      "guest-x", "Family (3): guest-a, guest-b, guest-c", "guest-y",
    ]);
  });

  it("leaves a group with a single guest as a person", () => {
    expect(arrange([group("Family", "a", "b")], [guest("a")])).toEqual(["guest-a"]);
  });

  it("lists a guest of several groups once, under the first", () => {
    expect(arrange([group("Family", "a", "b"), group("Work", "b", "c", "d")], [guest("a"), guest("b"), guest("c"), guest("d")])).toEqual([
      "Family (2): guest-a, guest-b", "Work (3): guest-c, guest-d",
    ]);
  });

  it("keeps a shared invitation apart from members invited on their own", () => {
    expect(arrange([group("Family", "a", "b")], [guest("s", "Family"), guest("a"), guest("b")])).toEqual([
      "Family shared", "guest-a", "guest-b",
    ]);
  });

  it("treats another planner's group as a plain guest", () => {
    expect(arrange([], [guest("s", "Theirs")])).toEqual(["guest-s"]);
  });
});
