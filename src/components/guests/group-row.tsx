import type { ReactElement } from "react";
import { getMessages } from "@/i18n/server";
import type { AddressBook } from "@/lib/contacts";
import type { GuestRow as Guest } from "@/lib/database.types";
import type { GuestListRow } from "@/utils/guest-groups";
import { guestReplies } from "@/utils/guest-replies";
import { FoldableGroup } from "./foldable-group";
import { GuestRow } from "./guest-row";
import { OpenGroup } from "./open-group";
import { PersonRow } from "./person-row";

interface GroupRowProps {
  readonly eventId: string;
  readonly row: Exclude<GuestListRow<Guest>, { readonly kind: "guest" }>;
  readonly book: AddressBook;
}

/** A group with one invitation for everyone, or with the guests who have their own under it. */
export async function GroupRow({ eventId, row, book }: GroupRowProps): Promise<ReactElement> {
  const t = (await getMessages()).guests;
  const { group } = row;
  const size = group.members.length;
  if (row.kind === "shared") {
    const { guest } = row;
    // Their reply can be for fewer or more people.
    const detail = guest.party_size === size ? undefined : t.partyOf(guest.party_size);
    return (
      <GuestRow guest={guest}>
        <OpenGroup eventId={eventId} group={group} contacts={book.contacts} detail={detail} />
      </GuestRow>
    );
  }
  const { coming, waiting } = guestReplies(row.guests);
  const replies = t.summary(coming, waiting);
  const detail = row.invited < size ? `${t.grouping.invited(row.invited, size)} · ${replies}` : replies;
  return (
    <FoldableGroup
      name={group.name}
      header={<OpenGroup eventId={eventId} group={group} contacts={book.contacts} detail={detail} />}
    >
      {row.guests.map((guest) => (
        <PersonRow key={guest.id} guest={guest} book={book} under={group.id} />
      ))}
    </FoldableGroup>
  );
}
