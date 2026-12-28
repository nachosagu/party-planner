import type { Metadata } from "next";
import { EventForm } from "@/components/event-form";
import { createEvent } from "../actions";

export const metadata: Metadata = { title: "New party" };

export default function NewEventPage() {
  return (
    <div className="max-w-xl">
      <h1 className="mb-6 text-3xl font-bold">New party</h1>
      <EventForm action={createEvent} />
    </div>
  );
}
