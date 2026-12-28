import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AutoCheckbox, AutoSelect } from "@/components/auto-submit";
import { CopyLink } from "@/components/copy-link";
import { DeleteEvent } from "@/components/delete-event";
import { EventForm } from "@/components/event-form";
import { MapLink } from "@/components/map-link";
import { SubmitButton } from "@/components/submit-button";
import type { EventRow, ExpenseRow, GuestRow, TaskKind, TaskRow } from "@/lib/database.types";
import { formatDate, formatMoney, isUuid } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";
import {
  addExpense,
  addGuest,
  addTask,
  deleteEvent,
  removeItem,
  setExpenseActual,
  setGuestStatus,
  setTaskDone,
  updateEvent,
} from "../actions";

export const metadata: Metadata = { title: "Party" };

export default function EventPage({ params }: PageProps<"/events/[id]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <EventDetails params={params} />
    </Suspense>
  );
}

async function EventDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireUser();
  if (!isUuid(id)) notFound();

  const [event, guests, tasks, expenses] = await Promise.all([
    supabase.from("events").select("*").eq("id", id).maybeSingle(),
    supabase.from("guests").select("*").eq("event_id", id).order("created_at"),
    supabase.from("tasks").select("*").eq("event_id", id).order("created_at"),
    supabase.from("expenses").select("*").eq("event_id", id).order("created_at"),
  ]);
  const error = event.error ?? guests.error ?? tasks.error ?? expenses.error;
  if (error) throw new Error(error.message);
  if (!event.data) notFound();

  return (
    <div className="grid gap-10">
      <header>
        <h1 className="text-3xl font-bold break-words">{event.data.title}</h1>
        <p className="mt-2 text-muted">{formatDate(event.data.starts_at)}</p>
        {event.data.location && <p className="text-muted break-words">{event.data.location}</p>}
        <MapLink location={event.data.location} placeId={event.data.location_place_id} />
        {event.data.description && (
          <p className="mt-3 whitespace-pre-line break-words">{event.data.description}</p>
        )}
        <details className="mt-4">
          <summary className="cursor-pointer text-sm underline">Edit party</summary>
          <div className="card mt-3 grid max-w-xl gap-6">
            <EventForm action={updateEvent.bind(null, id)} event={event.data} />
            <DeleteEvent action={deleteEvent.bind(null, id)} />
          </div>
        </details>
      </header>
      <Guests event={event.data} guests={guests.data ?? []} />
      <div className="grid gap-10 md:grid-cols-2">
        <Tasks eventId={id} kind="todo" heading="To do" tasks={tasks.data ?? []} />
        <Tasks eventId={id} kind="shopping" heading="Shopping" tasks={tasks.data ?? []} />
      </div>
      <Budget event={event.data} expenses={expenses.data ?? []} />
    </div>
  );
}

function Remove({ table, id, name }: { table: "guests" | "tasks" | "expenses"; id: string; name: string }) {
  return (
    <form action={removeItem.bind(null, table, id)}>
      <SubmitButton className="btn-link" aria-label={`Remove ${name}`}>
        Remove
      </SubmitButton>
    </form>
  );
}

function Guests({ event, guests }: { event: EventRow; guests: GuestRow[] }) {
  const coming = guests.filter((g) => g.status === "yes").reduce((sum, g) => sum + g.party_size, 0);
  const waiting = guests.filter((g) => g.status === "pending").length;
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Guests</h2>
          <p className="text-sm text-muted">
            {coming} coming, {waiting} yet to reply
          </p>
        </div>
        <CopyLink path={`/rsvp/${event.rsvp_token}`} label="Copy open invite link" />
      </div>
      <p className="mt-2 text-sm text-muted">
        Share the open link with a group, or copy a guest’s own link to invite them by name.
      </p>
      <ul className="mt-4 divide-y divide-line">
        {guests.map((guest) => (
          <li key={guest.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-40 flex-1">
              <p className="font-medium break-words">
                {guest.name}
                {guest.party_size > 1 && <span className="text-muted"> (party of {guest.party_size})</span>}
              </p>
              {guest.note && <p className="text-sm text-muted break-words">{guest.note}</p>}
            </div>
            <form action={setGuestStatus.bind(null, guest.id)}>
              <AutoSelect
                key={guest.status}
                className="input"
                name="status"
                defaultValue={guest.status}
                aria-label={`Reply from ${guest.name}`}
              >
                <option value="pending">No reply yet</option>
                <option value="yes">Coming</option>
                <option value="maybe">Maybe</option>
                <option value="no">Not coming</option>
              </AutoSelect>
            </form>
            <CopyLink path={`/rsvp/${guest.invite_token}`} label="Copy link" />
            <Remove table="guests" id={guest.id} name={guest.name} />
          </li>
        ))}
      </ul>
      <form action={addGuest.bind(null, event.id)} className="mt-3 flex gap-2">
        <input className="input flex-1" name="name" aria-label="Guest name" placeholder="Guest name" maxLength={100} required />
        <SubmitButton className="btn-secondary">Add guest</SubmitButton>
      </form>
    </section>
  );
}

function Tasks({
  eventId,
  kind,
  heading,
  tasks,
}: {
  eventId: string;
  kind: TaskKind;
  heading: string;
  tasks: TaskRow[];
}) {
  const items = tasks.filter((t) => t.kind === kind);
  return (
    <section>
      <h2 className="text-xl font-semibold">{heading}</h2>
      <p className="text-sm text-muted">
        {items.filter((t) => t.done).length} of {items.length} done
      </p>
      <ul className="mt-3 divide-y divide-line">
        {items.map((task) => (
          <li key={task.id} className="flex items-center gap-3 py-2">
            <form action={setTaskDone.bind(null, task.id)} className="min-w-0 flex-1">
              <label className="flex items-center gap-3">
                <AutoCheckbox key={String(task.done)} name="done" defaultChecked={task.done} className="size-5 shrink-0 accent-accent" />
                <span className={`min-w-0 break-words ${task.done ? "text-muted line-through" : ""}`}>
                  {task.title}
                  {task.assignee && <span className="text-sm text-muted"> · {task.assignee}</span>}
                </span>
              </label>
            </form>
            <Remove table="tasks" id={task.id} name={task.title} />
          </li>
        ))}
      </ul>
      <form action={addTask.bind(null, eventId, kind)} className="mt-3 flex flex-wrap gap-2">
        <input
          className="input min-w-32 flex-2"
          name="title"
          aria-label={kind === "todo" ? "Task" : "Item to buy"}
          placeholder={kind === "todo" ? "Task" : "Item to buy"}
          maxLength={200}
          required
        />
        <input className="input min-w-24 flex-1" name="assignee" aria-label="Who" placeholder="Who" maxLength={100} />
        <SubmitButton className="btn-secondary">Add</SubmitButton>
      </form>
    </section>
  );
}

function Budget({ event, expenses }: { event: EventRow; expenses: ExpenseRow[] }) {
  const money = (n: number) => formatMoney(n, event.currency);
  const planned = expenses.reduce((sum, e) => sum + e.planned, 0);
  const spent = expenses.reduce((sum, e) => sum + (e.actual ?? 0), 0);
  // Costs without an actual amount still count at their planned price.
  const left = event.budget - expenses.reduce((sum, e) => sum + (e.actual ?? e.planned), 0);
  return (
    <section>
      <h2 className="text-xl font-semibold">Budget</h2>
      <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          ["Budget", money(event.budget)],
          ["Planned", money(planned)],
          ["Spent", money(spent)],
          [left < 0 ? "Over budget" : "Expected to be left", money(Math.abs(left))],
        ].map(([label, value], i) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className={`text-lg font-semibold tabular-nums ${i === 3 && left < 0 ? "text-danger" : ""}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-4 divide-y divide-line">
        {expenses.map((expense) => (
          <li key={expense.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-40 flex-1">
              <p className="font-medium break-words">{expense.label}</p>
              <p className="text-sm text-muted">Planned {money(expense.planned)}</p>
            </div>
            <form action={setExpenseActual.bind(null, expense.id)} className="flex gap-2">
              <input
                key={expense.actual}
                className="input w-32"
                type="number"
                name="actual"
                min="0"
                max="9999999999"
                step="0.01"
                defaultValue={expense.actual ?? ""}
                placeholder="Actual cost"
                aria-label={`Actual cost of ${expense.label}`}
              />
              <SubmitButton className="btn-secondary">Save</SubmitButton>
            </form>
            <Remove table="expenses" id={expense.id} name={expense.label} />
          </li>
        ))}
      </ul>
      <form action={addExpense.bind(null, event.id)} className="mt-3 flex flex-wrap gap-2">
        <input className="input min-w-40 flex-1" name="label" aria-label="Cost" placeholder="Cost, e.g. catering" maxLength={200} required />
        <input
          className="input w-36"
          type="number"
          name="planned"
          min="0"
          max="9999999999"
          step="0.01"
          aria-label="Planned amount"
          placeholder="Planned"
          required
        />
        <SubmitButton className="btn-secondary">Add cost</SubmitButton>
      </form>
    </section>
  );
}
