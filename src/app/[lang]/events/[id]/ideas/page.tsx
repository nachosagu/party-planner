import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactElement } from "react";
import { DepositReminder } from "@/components/payments/deposit-reminder";
import { DecideStep } from "@/components/steps/decide-step";
import { IdeasStep } from "@/components/steps/ideas-step";
import { PlanningStep } from "@/components/steps/planning-step";
import { StepBar } from "@/components/steps/step-bar";
import { getMessages } from "@/i18n/server";
import { isUuid } from "@/lib/format";
import { loadItemProposals } from "@/lib/item-proposals";
import { loadParty } from "@/lib/party";
import { requireUser } from "@/lib/supabase/server";
import { loadVendorTypes } from "@/lib/vendor-types";
import { isPartyOver } from "@/utils/payments";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).party.nav.ideas });

export default async function IdeasPage({ params }: PageProps<"/[lang]/events/[id]/ideas">): Promise<ReactElement> {
  const { common } = await getMessages();
  return (
    <Suspense fallback={<p className="text-muted">{common.loading}</p>}>
      <Ideas params={params} />
    </Suspense>
  );
}

async function Ideas({ params }: { readonly params: Promise<{ id: string }> }): Promise<ReactElement> {
  const [{ id }, { party: t }] = await Promise.all([params, getMessages()]);
  const { supabase } = await requireUser();
  if (!isUuid(id)) notFound();

  const [party, tasks, types, proposals] = await Promise.all([
    loadParty(supabase, id),
    supabase.from("tasks").select("*").eq("event_id", id).order("created_at"),
    loadVendorTypes(supabase),
    loadItemProposals(supabase),
  ]);
  if (tasks.error) throw new Error(tasks.error.message);
  if (!party) notFound();

  const { event, items, expenses, payments } = party;
  const { step, currency } = event;
  const isOver = isPartyOver(event.starts_at, new Date());
  return (
    <div className="grid grid-cols-1 gap-10">
      <header>
        <p className="text-muted break-words">{event.title}</p>
        <h1 className="text-3xl font-bold">{t.nav.ideas}</h1>
      </header>
      <StepBar eventId={id} current={step} />
      {(isOver || step === "planning") && (
        <DepositReminder currency={currency} items={items} payments={payments} isOver={isOver} />
      )}
      {step === "ideas" && (
        <IdeasStep event={event} items={items} types={types} proposals={proposals} payments={payments} />
      )}
      {step === "deciding" && (
        <DecideStep event={event} items={items} types={types} expenses={expenses} payments={payments} />
      )}
      {step === "planning" && (
        <PlanningStep event={event} items={items} tasks={tasks.data} expenses={expenses} payments={payments} />
      )}
    </div>
  );
}
