import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDate } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your parties" };

export default function EventsPage() {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Your parties</h1>
        <Link href="/events/new" className="btn">
          New party
        </Link>
      </div>
      <Suspense fallback={<p className="mt-8 text-muted">Loading…</p>}>
        <EventList />
      </Suspense>
    </>
  );
}

async function EventList() {
  const { supabase } = await requireUser();
  const { data: events, error } = await supabase
    .from("events")
    .select("id, title, starts_at, location")
    .order("starts_at", { ascending: false });
  if (error) throw new Error(error.message);
  if (events.length === 0) {
    return <p className="mt-8 text-muted">Nothing planned yet. Create your first party and fill it with ideas.</p>;
  }
  return (
    <ul className="mt-8 grid gap-4 sm:grid-cols-2">
      {events.map((event) => (
        <li key={event.id}>
          <Link href={`/events/${event.id}`} className="card block h-full hover:border-accent">
            <h2 className="text-lg font-semibold break-words">{event.title}</h2>
            <p className="mt-1 text-sm text-muted">{formatDate(event.starts_at)}</p>
            {event.location && <p className="text-sm text-muted break-words">{event.location}</p>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
