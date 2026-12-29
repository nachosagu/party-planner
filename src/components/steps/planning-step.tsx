import type { ReactElement } from "react";
import { getMessages } from "@/i18n/server";
import type { EventItemRow, EventRow, ExpenseRow, GuestRow, TaskRow } from "@/lib/database.types";
import { usedLabels, type Payment } from "@/utils/payments";
import { Budget } from "../budget";
import { GuestList } from "../guest-list";
import { TaskList } from "../task-list";
import { VendorItem } from "./vendor-item";

interface PlanningStepProps {
  readonly event: EventRow;
  readonly items: ReadonlyArray<EventItemRow>;
  readonly guests: ReadonlyArray<GuestRow>;
  readonly tasks: ReadonlyArray<TaskRow>;
  readonly expenses: ReadonlyArray<ExpenseRow>;
  readonly payments: ReadonlyArray<Payment>;
}

export async function PlanningStep(props: PlanningStepProps): Promise<ReactElement> {
  const { event, items, guests, tasks, expenses, payments } = props;
  const { booking } = (await getMessages()).party;
  const kept = items.filter((item) => item.kept);
  const knownLabels = usedLabels(payments);
  const booked = kept.filter((item) => item.vendor_status === "booked").length;
  return (
    <>
      <section aria-labelledby="vendors-heading">
        <h2 id="vendors-heading" className="text-2xl font-semibold">
          {booking.title}
        </h2>
        <p className="mt-1 text-muted">
          {kept.length === 0 ? booking.none : booking.booked(booked, kept.length)}
        </p>
        <ul className="mt-3 divide-y divide-line">
          {kept.map((item) => (
            <VendorItem
              key={item.id}
              item={item}
              event={event}
              payments={payments.filter((payment) => payment.item_id === item.id)}
              knownLabels={knownLabels}
            />
          ))}
        </ul>
      </section>
      <GuestList event={event} guests={guests} />
      <div className="grid gap-10 md:grid-cols-2">
        <TaskList eventId={event.id} kind="todo" tasks={tasks} />
        <TaskList eventId={event.id} kind="shopping" tasks={tasks} />
      </div>
      <Budget event={event} items={items} expenses={expenses} payments={payments} />
    </>
  );
}
