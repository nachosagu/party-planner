import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteEvent, updateEvent } from "@/app/events/actions";
import { CollaboratorList } from "@/components/collaborators/collaborator-list";
import { DeleteEvent } from "@/components/delete-event";
import { EventForm } from "@/components/event-form";
import { MapLink } from "@/components/map-link";
import { DepositReminder } from "@/components/payments/deposit-reminder";
import { DecideStep } from "@/components/steps/decide-step";
import { IdeasStep } from "@/components/steps/ideas-step";
import { PlanningStep } from "@/components/steps/planning-step";
import { StepBar } from "@/components/steps/step-bar";
import { getLanguage, getMessages } from "@/i18n/server";
import { loadAgreedItems } from "@/lib/agreed-items";
import { formatDate, isUuid } from "@/lib/format";
import { loadItemProposals } from "@/lib/item-proposals";
import { requireUser } from "@/lib/supabase/server";
import { loadPayments } from "@/lib/payments";
import { loadVendorTypes } from "@/lib/vendor-types";
import { isPartyOver } from "@/utils/payments";
import { venueLoss } from "@/utils/venue-loss";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).party.title });

export default async function EventPage({ params }: PageProps<"/[lang]/events/[id]">) {
  const { common } = await getMessages();
  return (
    <Suspense fallback={<p className="text-muted">{common.loading}</p>}>
      <EventDetails params={params} />
    </Suspense>
  );
}

async function EventDetails({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, language, { party: t }] = await Promise.all([params, getLanguage(), getMessages()]);
  const { supabase, userId } = await requireUser();
  if (!isUuid(id)) notFound();

  const [event, items, guests, tasks, expenses, collaborators, types, payments, agreed, proposals] = await Promise.all([
    supabase.from("events").select("*").eq("id", id).maybeSingle(),
    supabase.from("event_items").select("*").eq("event_id", id).order("created_at"),
    supabase.from("guests").select("*").eq("event_id", id).order("created_at"),
    supabase.from("tasks").select("*").eq("event_id", id).order("created_at"),
    supabase.from("expenses").select("*").eq("event_id", id).order("created_at"),
    supabase.from("event_collaborators").select("*").eq("event_id", id).order("created_at"),
    loadVendorTypes(supabase),
    loadPayments(supabase, id),
    loadAgreedItems(supabase, id),
    loadItemProposals(supabase),
  ]);
  const error = event.error ?? items.error ?? guests.error ?? tasks.error ?? expenses.error ?? collaborators.error;
  if (error) throw new Error(error.message);
  if (!event.data) notFound();

  // TODO: use event.data as it is once the hosted database has 20261231000000_guest_prices.sql.
  const party = { ...event.data, expected_kids: event.data.expected_kids ?? 0 };
  const { step, currency } = party;
  const plannedItems = (items.data ?? []).map((item) => ({
    ...item,
    agreed: agreed.filter((entry) => entry.item_id === item.id),
  }));
  const venue = plannedItems.find((item) => item.is_place);
  const loss = venue ? venueLoss(venue, payments.some((payment) => payment.item_id === venue.id)) : "nothing";
  const placeWarning = venue && loss !== "nothing" ? t.place.confirmChange[loss](venue.name) : undefined;
  const isOver = isPartyOver(event.data.starts_at, new Date());
  return (
    <div className="grid gap-10">
      <header>
        <h1 className="text-3xl font-bold break-words">{event.data.title}</h1>
        <p className="mt-2 text-muted">{formatDate(event.data.starts_at, language)}</p>
        {event.data.location && <p className="text-muted break-words">{event.data.location}</p>}
        <MapLink location={event.data.location} placeId={event.data.location_place_id} />
        {event.data.description && (
          <p className="mt-3 whitespace-pre-line break-words">{event.data.description}</p>
        )}
        <details className="mt-4">
          <summary className="min-h-11 cursor-pointer py-3 text-sm underline">{t.form.edit}</summary>
          <div className="card mt-3 grid max-w-xl gap-6">
            <EventForm action={updateEvent.bind(null, id)} event={party} placeWarning={placeWarning} />
            {event.data.owner_id === userId && <DeleteEvent action={deleteEvent.bind(null, id)} />}
          </div>
        </details>
      </header>
      <CollaboratorList event={party} collaborators={collaborators.data ?? []} userId={userId} />
      <StepBar eventId={id} current={step} />
      {(isOver || step === "planning") && (
        <DepositReminder currency={currency} items={plannedItems} payments={payments} isOver={isOver} />
      )}
      {step === "ideas" && (
        <IdeasStep
          event={party}
          items={plannedItems}
          types={types}
          proposals={proposals}
          payments={payments}
        />
      )}
      {step === "deciding" && (
        <DecideStep
          event={party}
          items={plannedItems}
          types={types}
          expenses={expenses.data ?? []}
          payments={payments}
        />
      )}
      {step === "planning" && (
        <PlanningStep
          event={party}
          items={plannedItems}
          guests={guests.data ?? []}
          tasks={tasks.data ?? []}
          expenses={expenses.data ?? []}
          payments={payments}
        />
      )}
    </div>
  );
}
