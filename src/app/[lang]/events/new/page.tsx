import type { Metadata } from "next";
import { EventForm } from "@/components/event-form";
import { getMessages } from "@/i18n/server";
import { createEvent } from "@/app/events/actions";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).party.list.new });

export default async function NewEventPage() {
  const { party } = await getMessages();
  return (
    <div className="max-w-xl">
      <h1 className="mb-6 text-3xl font-bold">{party.list.new}</h1>
      <EventForm action={createEvent} />
    </div>
  );
}
