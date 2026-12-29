import Link from "next/link";
import { Suspense, type ReactElement } from "react";
import { addGuest, inviteContacts, setGuestStatus } from "@/app/events/actions";
import type { EventRow, GuestRow } from "@/lib/database.types";
import { loadAddressBook } from "@/lib/contacts";
import { requireUser } from "@/lib/supabase/server";
import { AutoSelect } from "./auto-submit";
import { InvitePicker } from "./contacts/invite-picker";
import { CopyLink } from "./copy-link";
import { RemoveItem } from "./remove-item";
import { SubmitButton } from "./submit-button";

interface GuestListProps {
  readonly event: EventRow;
  readonly guests: ReadonlyArray<GuestRow>;
}

export function GuestList({ event, guests }: GuestListProps): ReactElement {
  const coming = guests.filter((g) => g.status === "yes").reduce((sum, g) => sum + g.party_size, 0);
  const waiting = guests.filter((g) => g.status === "pending").length;
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Guests</h2>
          <p className="text-sm text-muted">
            {coming} coming, {waiting} yet to reply
          </p>
        </div>
        <CopyLink path={`/rsvp/${event.rsvp_token}`} label="Copy open invite link" />
      </div>
      <p className="mt-2 text-sm text-muted">
        Share the open link with a group, or copy a guest’s own link to invite them by name.
      </p>
      <ul className="mt-4 divide-y divide-line">
        {guests.map((guest) => (
          <li key={guest.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-40 flex-1">
              <p className="font-medium break-words">
                {guest.name}
                {guest.party_size > 1 && <span className="text-muted"> (party of {guest.party_size})</span>}
              </p>
              {guest.note && <p className="text-sm text-muted break-words">{guest.note}</p>}
            </div>
            <form action={setGuestStatus.bind(null, guest.id)}>
              <AutoSelect
                key={guest.status}
                className="input"
                name="status"
                defaultValue={guest.status}
                aria-label={`Reply from ${guest.name}`}
              >
                <option value="pending">No reply yet</option>
                <option value="yes">Coming</option>
                <option value="maybe">Maybe</option>
                <option value="no">Not coming</option>
              </AutoSelect>
            </form>
            <CopyLink path={`/rsvp/${guest.invite_token}`} label="Copy link" />
            <RemoveItem table="guests" id={guest.id} name={guest.name} />
          </li>
        ))}
      </ul>
      <Suspense>
        <InviteFromContacts eventId={event.id} guests={guests} />
      </Suspense>
      <form action={addGuest.bind(null, event.id)} className="mt-3 flex gap-2">
        <input className="input flex-1" name="name" aria-label="Guest name" placeholder="Guest name" maxLength={100} required />
        <SubmitButton className="btn-secondary">Add guest</SubmitButton>
      </form>
    </section>
  );
}

interface InviteFromContactsProps {
  readonly eventId: string;
  readonly guests: ReadonlyArray<GuestRow>;
}

async function InviteFromContacts({ eventId, guests }: InviteFromContactsProps): Promise<ReactElement> {
  const { supabase } = await requireUser();
  const { contacts, groups } = await loadAddressBook(supabase);
  return (
    <details className="mt-3">
      <summary className="min-h-11 cursor-pointer py-3 text-sm underline">Invite from contacts</summary>
      <div className="card">
        {contacts.length === 0 && groups.length === 0 ? (
          <Link href="/contacts" className="inline-block py-3 underline">
            Import or add contacts first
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
