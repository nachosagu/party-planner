import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getLanguage, getMessages } from "@/i18n/server";
import { formatDate } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).party.list.title });

export default async function EventsPage() {
  const { common, party } = await getMessages();
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">{party.list.title}</h1>
        <Link href="/events/new" className="btn">
          {party.list.new}
        </Link>
      </div>
      <Suspense fallback={<p className="mt-8 text-muted">{common.loading}</p>}>
        <EventList />
      </Suspense>
    </>
  );
}

async function EventList() {
  const [{ supabase, userId }, language, { party, collaborators }] = await Promise.all([requireUser(), getLanguage(), getMessages()]);
  const { data: events, error } = await supabase
    .from("events")
    .select("id, owner_id, title, starts_at, location")
    .order("starts_at", { ascending: false });
  if (error) throw new Error(error.message);
  if (events.length === 0) {
    return <p className="mt-8 text-muted">{party.list.empty}</p>;
  }
  return (
    <ul className="mt-8 grid gap-4 sm:grid-cols-2">
      {events.map((event) => (
        <li key={event.id}>
          <Link href={`/events/${event.id}`} className="card block h-full hover:border-accent">
            <h2 className="text-lg font-semibold break-words">{event.title}</h2>
            <p className="mt-1 text-sm text-muted">{formatDate(event.starts_at, language)}</p>
            {event.owner_id !== userId && <p className="mt-1 text-sm font-medium">{collaborators.shared}</p>}
            {event.location && <p className="text-sm text-muted break-words">{event.location}</p>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
