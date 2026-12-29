import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactElement } from "react";
import { IdeaSearch } from "@/components/plan/idea-search";
import { isUuid } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";
import { addEventItem, setEventPlace } from "../../actions";

export const metadata: Metadata = { title: "Add ideas" };

export default function AddIdeasPage({ params }: PageProps<"/events/[id]/add">): ReactElement {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <AddIdeas params={params} />
    </Suspense>
  );
}

async function AddIdeas({ params }: { readonly params: Promise<{ id: string }> }): Promise<ReactElement> {
  const { id } = await params;
  const { supabase } = await requireUser();
  if (!isUuid(id)) notFound();

  const [event, items] = await Promise.all([
    supabase.from("events").select("title, location").eq("id", id).maybeSingle(),
    supabase.from("event_items").select("category, name").eq("event_id", id),
  ]);
  const error = event.error ?? items.error;
  if (error) throw new Error(error.message);
  if (!event.data) notFound();

  const { title, location } = event.data;
  const planned = items.data ?? [];
  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/events/${id}`} className="inline-flex min-h-11 min-w-11 max-w-full items-center underline">
        <span aria-hidden="true" className="mr-1">
          ←
        </span>
        <span className="min-w-0 break-words">{title}</span>
      </Link>
      <h1 className="mt-2 text-3xl font-bold">What will your party have?</h1>
      {location && <p className="mt-1 text-muted break-words">{location}</p>}
      <p className="mt-1 mb-6 text-muted">Add whatever sounds good. You can always take it out later.</p>
      <IdeaSearch
        items={planned}
        hasPlace={location !== ""}
        addItem={addEventItem.bind(null, id)}
        setPlace={setEventPlace.bind(null, id)}
      />
      <div className="sticky bottom-0 mt-6 border-t border-line bg-background py-3">
        <Link href={`/events/${id}`} className="btn w-full sm:w-auto">
          {planned.length === 0 ? "Done" : `Done · ${planned.length} in your plan`}
        </Link>
      </div>
    </div>
  );
}
