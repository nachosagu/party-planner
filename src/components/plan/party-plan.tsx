import Link from "next/link";
import type { ReactElement } from "react";
import type { EventItemRow } from "@/lib/database.types";
import { ITEM_CATEGORIES } from "@/lib/item-ideas";
import { RemoveItem } from "../remove-item";

interface PartyPlanProps {
  readonly eventId: string;
  readonly items: ReadonlyArray<EventItemRow>;
}

export function PartyPlan({ eventId, items }: PartyPlanProps): ReactElement {
  const addIdeas = (
    <Link href={`/events/${eventId}/add`} className="btn">
      Add ideas
    </Link>
  );
  return (
    <section aria-labelledby="plan-heading">
      <h2 id="plan-heading" className="text-2xl font-semibold">
        Your plan
      </h2>
      {items.length === 0 ? (
        <div className="mt-3 rounded-xl border-2 border-dashed border-line px-4 py-12 text-center">
          <p className="mb-4 text-muted">Nothing here yet. Add your first idea and watch the party take shape.</p>
          {addIdeas}
        </div>
      ) : (
        <>
          <div className="card mt-3 mb-4 grid gap-4">
            {ITEM_CATEGORIES.map(({ id, label, icon }) => (
              <PlanCategory key={id} label={label} icon={icon} items={items.filter((item) => item.category === id)} />
            ))}
          </div>
          {addIdeas}
        </>
      )}
    </section>
  );
}

interface PlanCategoryProps {
  readonly label: string;
  readonly icon: string;
  readonly items: ReadonlyArray<EventItemRow>;
}

function PlanCategory({ label, icon, items }: PlanCategoryProps): ReactElement | null {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="text-sm font-medium text-muted">
        <span aria-hidden="true">{icon}</span> {label}
      </h3>
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-1">
            <span className="min-w-0 break-words">{item.name}</span>
            <RemoveItem table="event_items" id={item.id} name={item.name} />
          </li>
        ))}
      </ul>
    </div>
  );
}
