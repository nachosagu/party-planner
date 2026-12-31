import Link from "next/link";
import type { ReactElement } from "react";
import { getMessages } from "@/i18n/server";
import type { EventRow } from "@/lib/database.types";
import { MapLink } from "../map-link";

interface PlaceSummaryProps {
  readonly event: Pick<EventRow, "id" | "location" | "location_place_id">;
}

/** Where the party will be. */
export async function PlaceSummary({ event }: PlaceSummaryProps): Promise<ReactElement> {
  const { summary: t, plan } = (await getMessages()).party;
  return (
    <section aria-labelledby="place-heading" className="card grid min-w-0 content-start gap-2">
      <h2 id="place-heading" className="text-xl font-semibold">
        {t.place}
      </h2>
      {event.location ? (
        <>
          <p className="text-lg break-words">{event.location}</p>
          <div>
            <MapLink location={event.location} placeId={event.location_place_id} />
          </div>
        </>
      ) : (
        <>
          <p className="text-muted">{t.noPlace}</p>
          <Link href={`/events/${event.id}/add`} className="inline-flex min-h-11 items-center justify-self-start underline">
            {plan.addIdeas}
          </Link>
        </>
      )}
    </section>
  );
}
