import type { AddressBook, ContactGroup } from "@/lib/contacts";
import type { GuestRow } from "@/lib/database.types";

/** Whole groups can't be grouped again, and neither can another planner's contacts, which are private. */
export function canBeGrouped(
  { contact_id, group_id }: Pick<GuestRow, "contact_id" | "group_id">,
  { contacts }: Pick<AddressBook, "contacts">,
): boolean {
  if (group_id !== null) return false;
  return contact_id === null || contacts.some(({ id }) => id === contact_id);
}

/** The names of the user's groups that a guest belongs to. */
export const groupNamesOf = (
  { contact_id }: Pick<GuestRow, "contact_id">,
  { groups }: Pick<AddressBook, "groups">,
): ReadonlyArray<string> =>
  contact_id === null ? [] : groups.filter(({ members }) => members.some(({ id }) => id === contact_id)).map(({ name }) => name);

type GuestOrigin = Pick<GuestRow, "id" | "contact_id" | "group_id">;

export type GuestListRow<Guest extends GuestOrigin> =
  | { readonly kind: "guest"; readonly guest: Guest }
  /** One invitation for the whole group. */
  | { readonly kind: "shared"; readonly group: ContactGroup; readonly guest: Guest }
  /** Members with their own invitations. `invited` also counts those listed under another group. */
  | { readonly kind: "members"; readonly group: ContactGroup; readonly guests: ReadonlyArray<Guest>; readonly invited: number };

/** Puts guests under the user's groups, each where its first guest was. A group needs at least two guests to list. */
export function arrangeGuests<Guest extends GuestOrigin>(
  guests: ReadonlyArray<Guest>,
  { groups }: Pick<AddressBook, "groups">,
): ReadonlyArray<GuestListRow<Guest>> {
  const sharedIds = new Set(guests.flatMap(({ group_id }) => group_id ?? []));
  const rowOf = new Map<string, GuestListRow<Guest>>();
  for (const group of groups) {
    if (sharedIds.has(group.id)) continue;
    const memberIds = new Set(group.members.map(({ id }) => id));
    const invited = guests.filter(({ contact_id }) => contact_id !== null && memberIds.has(contact_id));
    const listed = invited.filter(({ id }) => !rowOf.has(id));
    if (listed.length < 2) continue;
    const row = { kind: "members", group, guests: listed, invited: invited.length } as const;
    for (const { id } of listed) rowOf.set(id, row);
  }
  const rows = guests.map((guest): GuestListRow<Guest> => {
    const shared = groups.find(({ id }) => id === guest.group_id);
    return shared ? { kind: "shared", group: shared, guest } : (rowOf.get(guest.id) ?? { kind: "guest", guest });
  });
  // Every guest of a group has the same row.
  return [...new Set(rows)];
}
