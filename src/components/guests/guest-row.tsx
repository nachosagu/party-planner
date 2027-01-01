import type { ReactElement, ReactNode } from "react";
import { setGuestStatus } from "@/app/events/actions";
import { getMessages } from "@/i18n/server";
import type { GuestRow as Guest } from "@/lib/database.types";
import { AutoSelect } from "../auto-submit";
import { CopyLink } from "../copy-link";
import { RemoveItem } from "../remove-item";

interface GuestRowProps {
  readonly guest: Guest;
  /** Who the invitation is for. */
  readonly children: ReactNode;
}

/** An invitation, with its reply, its link and its note. */
export async function GuestRow({ guest, children }: GuestRowProps): Promise<ReactElement> {
  const t = (await getMessages()).guests;
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-40 flex-1">
        {children}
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
  );
}
