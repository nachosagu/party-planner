import Link from "next/link";
import type { ReactElement } from "react";
import { getMessages } from "@/i18n/server";
import type { EventRow } from "@/lib/database.types";
import { adultsOf } from "@/utils/guest-count";
import type { GuestReplies } from "@/utils/guest-replies";

interface GuestSummaryProps {
  readonly event: Pick<EventRow, "id" | "expected_guests" | "expected_kids">;
  readonly replies: GuestReplies;
}

/** How many people are expected, and how many of them confirmed. */
export async function GuestSummary({ event, replies }: GuestSummaryProps): Promise<ReactElement> {
  const { party, guests, contacts } = await getMessages();
  const t = party.summary;
  const { expected_guests: expected, expected_kids: kids } = event;
  const { coming, waiting } = replies;
  return (
    <section aria-labelledby="guests-heading" className="card grid min-w-0 content-start gap-2">
      <h2 id="guests-heading" className="text-xl font-semibold">
        {guests.title}
      </h2>
      {expected === null ? (
        <p className="text-muted">{t.noGuestCount}</p>
      ) : (
        <p className="text-lg font-semibold">{t.expected(expected)}</p>
      )}
      {kids > 0 && <p className="text-muted">{contacts.members(adultsOf(event) ?? 0, kids)}</p>}
      <p>{t.confirmed(coming)}</p>
      {waiting > 0 && <p className="text-muted">{t.waiting(waiting)}</p>}
      <Link href={`/events/${event.id}/guests`} className="inline-flex min-h-11 items-center justify-self-start underline">
        {t.seeGuests}
      </Link>
    </section>
  );
}
