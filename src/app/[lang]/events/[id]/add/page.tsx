import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactElement } from "react";
import { addEventItem, setEventPlace } from "@/app/events/actions";
import { IdeaSearch } from "@/components/plan/idea-search";
import { getMessages } from "@/i18n/server";
import { isUuid } from "@/lib/format";
import { loadItemProposals } from "@/lib/item-proposals";
import { requireUser } from "@/lib/supabase/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).party.ideas.pageTitle });

export default async function AddIdeasPage({ params }: PageProps<"/[lang]/events/[id]/add">): Promise<ReactElement> {
  const { common } = await getMessages();
  return (
    <Suspense fallback={<p className="text-muted">{common.loading}</p>}>
      <AddIdeas params={params} />
    </Suspense>
  );
}

async function AddIdeas({ params }: { readonly params: Promise<{ id: string }> }): Promise<ReactElement> {
  const [{ id }, { party }] = await Promise.all([params, getMessages()]);
  const { supabase } = await requireUser();
  if (!isUuid(id)) notFound();

  const [event, items, proposals] = await Promise.all([
    supabase.from("events").select("title, location, currency, expected_guests").eq("id", id).maybeSingle(),
    supabase.from("event_items").select("type_id, name, vendor_id").eq("event_id", id),
    loadItemProposals(supabase),
  ]);
  const error = event.error ?? items.error;
  if (error) throw new Error(error.message);
  if (!event.data) notFound();

  const { title, location } = event.data;
  const planned = items.data ?? [];
  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/events/${id}/ideas`} className="inline-flex min-h-11 min-w-11 max-w-full items-center underline">
        <span aria-hidden="true" className="mr-1">
          ←
        </span>
        <span className="min-w-0 break-words">{title}</span>
      </Link>
      <h1 className="mt-2 text-3xl font-bold">{party.ideas.heading}</h1>
      {location && <p className="mt-1 text-muted break-words">{location}</p>}
      <p className="mt-1 mb-6 text-muted">{party.ideas.intro}</p>
      <IdeaSearch
        eventId={id}
        items={planned}
        pending={proposals.map(({ name }) => name)}
        party={event.data}
        hasPlace={location !== ""}
        addItem={addEventItem.bind(null, id)}
        setPlace={setEventPlace.bind(null, id)}
      />
      <div className="sticky bottom-0 mt-6 border-t border-line bg-background py-3">
        <Link href={`/events/${id}/ideas`} className="btn w-full sm:w-auto">
          {party.ideas.done(planned.length)}
        </Link>
      </div>
    </div>
  );
}
