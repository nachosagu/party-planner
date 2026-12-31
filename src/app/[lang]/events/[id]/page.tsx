import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactElement } from "react";
import { deleteEvent, updateEvent } from "@/app/events/actions";
import { CollaboratorList } from "@/components/collaborators/collaborator-list";
import { DeleteEvent } from "@/components/delete-event";
import { EventForm } from "@/components/event-form";
import { PartySummary } from "@/components/summary/party-summary";
import { getLanguage, getMessages } from "@/i18n/server";
import { formatDate, isUuid } from "@/lib/format";
import { loadParty } from "@/lib/party";
import { requireUser } from "@/lib/supabase/server";
import { guestReplies } from "@/utils/guest-replies";
import { venueLoss } from "@/utils/venue-loss";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).party.nav.summary });

export default async function SummaryPage({ params }: PageProps<"/[lang]/events/[id]">): Promise<ReactElement> {
  const { common } = await getMessages();
  return (
    <Suspense fallback={<p className="text-muted">{common.loading}</p>}>
      <Summary params={params} />
    </Suspense>
  );
}

async function Summary({ params }: { readonly params: Promise<{ id: string }> }): Promise<ReactElement> {
  const [{ id }, language, { party: t }] = await Promise.all([params, getLanguage(), getMessages()]);
  const { supabase, userId } = await requireUser();
  if (!isUuid(id)) notFound();

  const [party, collaborators, guests] = await Promise.all([
    loadParty(supabase, id),
    supabase.from("event_collaborators").select("*").eq("event_id", id).order("created_at"),
    supabase.from("guests").select("status, party_size").eq("event_id", id),
  ]);
  const error = collaborators.error ?? guests.error;
  if (error) throw new Error(error.message);
  if (!party) notFound();

  const { event, items, payments } = party;
  const venue = items.find((item) => item.is_place);
  const loss = venue ? venueLoss(venue, payments.some((payment) => payment.item_id === venue.id)) : "nothing";
  const placeWarning = venue && loss !== "nothing" ? t.place.confirmChange[loss](venue.name) : undefined;
  return (
    <div className="grid grid-cols-1 gap-10">
      <header>
        <h1 className="text-3xl font-bold break-words">{event.title}</h1>
        <p className="mt-2 text-muted">{formatDate(event.starts_at, language)}</p>
        {event.description && <p className="mt-3 whitespace-pre-line break-words">{event.description}</p>}
        <details className="mt-4">
          <summary className="min-h-11 cursor-pointer py-3 text-sm underline">{t.form.edit}</summary>
          <div className="card mt-3 grid max-w-xl gap-6">
            <EventForm action={updateEvent.bind(null, id)} event={event} placeWarning={placeWarning} />
            {event.owner_id === userId && <DeleteEvent action={deleteEvent.bind(null, id)} />}
          </div>
        </details>
      </header>
      <PartySummary party={party} replies={guestReplies(guests.data ?? [])} />
      <CollaboratorList event={event} collaborators={collaborators.data ?? []} userId={userId} />
    </div>
  );
}
