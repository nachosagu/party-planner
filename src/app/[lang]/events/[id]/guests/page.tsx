import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactElement } from "react";
import { GuestList } from "@/components/guest-list";
import { getMessages } from "@/i18n/server";
import { isUuid } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).guests.title });

export default async function GuestsPage({ params }: PageProps<"/[lang]/events/[id]/guests">): Promise<ReactElement> {
  const { common } = await getMessages();
  return (
    <Suspense fallback={<p className="text-muted">{common.loading}</p>}>
      <Guests params={params} />
    </Suspense>
  );
}

async function Guests({ params }: { readonly params: Promise<{ id: string }> }): Promise<ReactElement> {
  const { id } = await params;
  const { supabase } = await requireUser();
  if (!isUuid(id)) notFound();

  const [event, guests] = await Promise.all([
    supabase.from("events").select("*").eq("id", id).maybeSingle(),
    supabase.from("guests").select("*").eq("event_id", id).order("created_at"),
  ]);
  const error = event.error ?? guests.error;
  if (error) throw new Error(error.message);
  if (!event.data) notFound();

  // TODO: use event.data as it is once the hosted database has 20261231000000_guest_prices.sql.
  const party = { ...event.data, expected_kids: event.data.expected_kids ?? 0 };
  return <GuestList event={party} guests={guests.data ?? []} />;
}
