import type { ReactElement } from "react";
import { getMessages } from "@/i18n/server";
import type { AddressBook } from "@/lib/contacts";
import type { GuestRow as Guest } from "@/lib/database.types";
import { canBeGrouped, groupNamesOf } from "@/utils/guest-groups";
import { GuestCheckbox } from "./guest-checkbox";
import { GuestRow } from "./guest-row";

interface PersonRowProps {
  readonly guest: Guest;
  readonly book: AddressBook;
  /** The group this row is under, if any. */
  readonly under?: string;
}

/** A guest who isn't a whole group, with a checkbox to group them. */
export async function PersonRow({ guest, book, under }: PersonRowProps): Promise<ReactElement> {
  const t = (await getMessages()).guests;
  const groupNames = groupNamesOf(guest, { groups: book.groups.filter(({ id }) => id !== under) });
  return (
    <GuestRow guest={guest}>
      <div className="flex items-center gap-1">
        {canBeGrouped(guest, book) ? <GuestCheckbox id={guest.id} name={guest.name} /> : <span className="w-11 shrink-0" />}
        <div className="min-w-0 flex-1">
          <p className="font-medium break-words">
            {guest.name}
            {guest.party_size > 1 && <span className="text-muted"> {t.partyOf(guest.party_size)}</span>}
          </p>
          {groupNames.length > 0 && <p className="text-sm break-words text-muted">{t.grouping.memberOf(groupNames)}</p>}
        </div>
      </div>
    </GuestRow>
  );
}
