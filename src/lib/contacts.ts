import type { SupabaseClient } from "@supabase/supabase-js";
import type { ContactKind, Database } from "./database.types";

export interface Contact {
  readonly id: string;
  readonly name: string;
  readonly phone: string;
  readonly email: string;
  readonly kind: ContactKind;
  readonly fromGoogle: boolean;
}

export interface ContactGroup {
  readonly id: string;
  readonly name: string;
  readonly members: ReadonlyArray<Contact>;
}

export interface AddressBook {
  readonly contacts: ReadonlyArray<Contact>;
  readonly groups: ReadonlyArray<ContactGroup>;
}

/** An invitation is for at most 20 people, and one invitation covers a group. */
export const MAX_GROUP_MEMBERS = 20;

// The API returns at most 1000 rows per request (`max_rows` in supabase/config.jsonc).
const PAGE_SIZE = 1000;

type Page<Row> = PromiseLike<{ data: Row[] | null; error: { message: string } | null }>;

async function fetchAll<Row>(getPage: (from: number, to: number) => Page<Row>): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const { data, error } = await getPage(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

/** All contacts and groups of the signed-in user, by name. */
export async function loadAddressBook(supabase: SupabaseClient<Database>): Promise<AddressBook> {
  const [contactRows, groupRows, memberRows] = await Promise.all([
    fetchAll((from, to) =>
      supabase.from("contacts").select("id, name, phone, email, kind, google_id").order("name").order("id").range(from, to),
    ),
    fetchAll((from, to) => supabase.from("contact_groups").select("id, name").order("name").order("id").range(from, to)),
    fetchAll((from, to) =>
      supabase.from("contact_group_members").select("group_id, contact_id").order("group_id").order("contact_id").range(from, to),
    ),
  ]);

  const contacts = contactRows.map(({ google_id, ...row }): Contact => ({ ...row, fromGoogle: google_id !== null }));
  const contactsById = new Map(contacts.map((contact) => [contact.id, contact]));
  const membersByGroup = new Map<string, Contact[]>();
  for (const { group_id, contact_id } of memberRows) {
    const contact = contactsById.get(contact_id);
    if (contact) membersByGroup.set(group_id, [...(membersByGroup.get(group_id) ?? []), contact]);
  }
  // Adults first, then by name.
  const order = (a: Contact, b: Contact): number => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name);
  const groups = groupRows.map((group) => ({ ...group, members: (membersByGroup.get(group.id) ?? []).sort(order) }));
  return { contacts, groups };
}

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** For example "2 adults, 1 kid". */
export function describeMembers(members: ReadonlyArray<Pick<Contact, "kind">>): string {
  const kids = members.filter((m) => m.kind === "child").length;
  const adults = members.length - kids;
  return [adults > 0 && count(adults, "adult", "adults"), kids > 0 && count(kids, "kid", "kids")]
    .filter(Boolean)
    .join(", ");
}
