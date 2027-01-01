import type { AddressBook, Contact, ContactGroup } from "@/lib/contacts";
import { matchesSearch } from "./matches-search";

export const MAX_GUEST_OPTIONS = 8;

interface OptionBase {
  readonly id: string;
  readonly name: string;
  readonly isInvited: boolean;
}

export type GuestOption =
  | (OptionBase & { readonly kind: "group"; readonly members: ContactGroup["members"] })
  /** `coveredBy` is an invited group this contact belongs to. They can still get their own invitation. */
  | (OptionBase & { readonly kind: "contact"; readonly contact: Contact; readonly coveredBy: string | null });

export interface FoundGuests {
  readonly options: ReadonlyArray<GuestOption>;
  /** How many match, including those left out of `options`. */
  readonly total: number;
  /** The name for a new contact, or null when somebody matches. */
  readonly newName: string | null;
}

/** Groups and contacts that match the search. Those already on the guest list come last. */
export function findGuests(book: AddressBook, invitedIds: ReadonlyArray<string>, search: string): FoundGuests {
  const typed = search.trim();
  if (typed === "") return { options: [], total: 0, newName: null };
  const invited = new Set(invitedIds);
  const invitedGroups = book.groups.filter(({ id }) => invited.has(id));

  const groups = book.groups
    .filter(({ name, members }) => matchesSearch(typed, [name, ...members.map((member) => member.name)]))
    .map(({ id, name, members }): GuestOption => {
      const hasEveryone = members.length > 0 && members.every((member) => invited.has(member.id));
      return { kind: "group", id, name, members, isInvited: invited.has(id) || hasEveryone };
    });
  const contacts = book.contacts
    .filter(({ name, phone, email }) => matchesSearch(typed, [name, phone, email]))
    .map((contact): GuestOption => {
      const { id, name } = contact;
      const covering = invitedGroups.find(({ members }) => members.some((member) => member.id === id));
      return { kind: "contact", id, name, contact, isInvited: invited.has(id), coveredBy: covering?.name ?? null };
    });

  const found = [...groups, ...contacts].sort((a, b) => Number(a.isInvited) - Number(b.isInvited));
  return { options: found.slice(0, MAX_GUEST_OPTIONS), total: found.length, newName: found.length === 0 ? typed : null };
}
