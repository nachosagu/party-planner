import Link from "next/link";
import { Suspense, type ReactElement } from "react";
import { addGuest, inviteContacts, setGuestStatus } from "@/app/events/actions";
import type { EventRow, GuestRow } from "@/lib/database.types";
import { getMessages } from "@/i18n/server";
import { loadAddressBook } from "@/lib/contacts";
import { requireUser } from "@/lib/supabase/server";
import { guestsOf } from "@/utils/guest-count";
import { guestReplies } from "@/utils/guest-replies";
import { AutoSelect } from "./auto-submit";
import { InvitePicker } from "./contacts/invite-picker";
import { CopyLink } from "./copy-link";
import { GuestCount } from "./guest-count";
import { RemoveItem } from "./remove-item";
import { SubmitButton } from "./submit-button";

interface GuestListProps {
  readonly event: Pick<EventRow, "id" | "title" | "expected_guests" | "expected_kids" | "rsvp_token">;
  readonly guests: ReadonlyArray<GuestRow>;
}

export async function GuestList({ event, guests }: GuestListProps): Promise<ReactElement> {
  const t = (await getMessages()).guests;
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
      <ul className="mt-4 divide-y divide-line">
        {guests.map((guest) => (
          <li key={guest.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-40 flex-1">
              <p className="font-medium break-words">
                {guest.name}
                {guest.party_size > 1 && <span className="text-muted"> {t.partyOf(guest.party_size)}</span>}
              </p>
              {guest.note && <p className="text-sm text-muted break-words">{guest.note}</p>}
            </div>
            <form action={setGuestStatus.bind(null, guest.id)}>
              <AutoSelect
                key={guest.status}
                className="input"
                name="status"
                defaultValue={guest.status}
                aria-label={t.replyFrom(guest.name)}
              >
                <option value="pending">{t.status.pending}</option>
                <option value="yes">{t.status.yes}</option>
                <option value="maybe">{t.status.maybe}</option>
                <option value="no">{t.status.no}</option>
              </AutoSelect>
            </form>
            <CopyLink path={`/rsvp/${guest.invite_token}`} label={t.copyLink} />
            <RemoveItem table="guests" id={guest.id} name={guest.name} />
          </li>
        ))}
      </ul>
      <Suspense>
        <InviteFromContacts eventId={event.id} guests={guests} />
      </Suspense>
      <form action={addGuest.bind(null, event.id)} className="mt-3 flex gap-2">
        <input className="input flex-1" name="name" aria-label={t.name} placeholder={t.name} maxLength={100} required />
        <SubmitButton className="btn-secondary">{t.add}</SubmitButton>
      </form>
    </>
  );
}

interface InviteFromContactsProps {
  readonly eventId: string;
  readonly guests: ReadonlyArray<GuestRow>;
}

async function InviteFromContacts({ eventId, guests }: InviteFromContactsProps): Promise<ReactElement> {
  const [{ supabase }, t] = await Promise.all([requireUser(), getMessages()]);
  const { contacts, groups } = await loadAddressBook(supabase);
  return (
    <details className="mt-3">
      <summary className="min-h-11 cursor-pointer py-3 text-sm underline">{t.contacts.invite.title}</summary>
      <div className="card">
        {contacts.length === 0 && groups.length === 0 ? (
          <Link href="/contacts" className="inline-block py-3 underline">
            {t.contacts.invite.addFirst}
          </Link>
        ) : (
          <InvitePicker
            action={inviteContacts.bind(null, eventId)}
            contacts={contacts}
            groups={groups}
            invitedIds={guests.flatMap((guest) => guest.group_id ?? guest.contact_id ?? [])}
          />
        )}
      </div>
    </details>
  );
}
