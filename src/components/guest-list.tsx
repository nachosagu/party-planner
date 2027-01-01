import Link from "next/link";
import { Suspense, type ReactElement } from "react";
import type { EventRow, GuestRow as Guest } from "@/lib/database.types";
import { getMessages } from "@/i18n/server";
import { loadAddressBook, type AddressBook } from "@/lib/contacts";
import { requireUser } from "@/lib/supabase/server";
import { guestsOf } from "@/utils/guest-count";
import { arrangeGuests, canBeGrouped } from "@/utils/guest-groups";
import { guestReplies } from "@/utils/guest-replies";
import { GuestSearch } from "./contacts/guest-search";
import { CopyLink } from "./copy-link";
import { GuestCount } from "./guest-count";
import { GroupRow } from "./guests/group-row";
import { GuestSelection } from "./guests/guest-selection";
import { PersonRow } from "./guests/person-row";

interface GuestListProps {
  readonly event: Pick<EventRow, "id" | "title" | "expected_guests" | "expected_kids" | "rsvp_token">;
  readonly guests: ReadonlyArray<Guest>;
}

export async function GuestList({ event, guests }: GuestListProps): Promise<ReactElement> {
  const [{ supabase }, { common, guests: t }] = await Promise.all([requireUser(), getMessages()]);
  // Not awaited, so that the rest of the page doesn't wait for it.
  const book = loadAddressBook(supabase);
  const { coming, waiting } = guestReplies(guests);
  return (
    <>
      <header className="mb-6">
        <p className="text-muted break-words">{event.title}</p>
        <h1 className="text-3xl font-bold">{t.title}</h1>
        <p className="mt-1 text-muted">
          {event.expected_guests !== null
            ? t.expected(event.expected_guests, coming, waiting)
            : guests.length === 0
              ? t.nobody
              : t.summary(coming, waiting)}
        </p>
      </header>
      <div className="mb-6">
        <GuestCount eventId={event.id} guests={guestsOf(event)} />
      </div>
      <CopyLink path={`/rsvp/${event.rsvp_token}`} label={t.copyOpenLink} />
      <p className="mt-2 text-sm text-muted">{t.linkHint}</p>
      <div className="mt-6 min-h-18">
        <Suspense>
          <AddGuests eventId={event.id} guests={guests} book={book} />
        </Suspense>
      </div>
      <Suspense fallback={<p className="mt-4 text-muted">{common.loading}</p>}>
        <GuestRows eventId={event.id} guests={guests} book={book} />
      </Suspense>
    </>
  );
}

interface WithAddressBookProps {
  readonly eventId: string;
  readonly guests: ReadonlyArray<Guest>;
  /** The signed-in user's contacts and groups. */
  readonly book: Promise<AddressBook>;
}

async function AddGuests({ eventId, guests, book }: WithAddressBookProps): Promise<ReactElement> {
  const [{ contacts, groups }, t] = await Promise.all([book, getMessages()]);
  return (
    <>
      <GuestSearch
        eventId={eventId}
        contacts={contacts}
        groups={groups}
        invitedIds={guests.flatMap((guest) => guest.group_id ?? guest.contact_id ?? [])}
      />
      {contacts.length === 0 && (
        <Link href="/contacts" className="inline-block py-3 underline">
          {t.guests.search.import}
        </Link>
      )}
    </>
  );
}

async function GuestRows({ eventId, guests, book }: WithAddressBookProps): Promise<ReactElement> {
  const addressBook = await book;
  const selectable = guests.filter((guest) => canBeGrouped(guest, addressBook));
  return (
    <GuestSelection eventId={eventId} guests={selectable.map(({ id, name }) => ({ id, name }))}>
      <ul className="mt-4 divide-y divide-line">
        {arrangeGuests(guests, addressBook).map((row) =>
          row.kind === "guest" ? (
            <PersonRow key={row.guest.id} guest={row.guest} book={addressBook} />
          ) : (
            <GroupRow key={row.group.id} eventId={eventId} row={row} book={addressBook} />
          ),
        )}
      </ul>
    </GuestSelection>
  );
}
