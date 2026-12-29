import Link from "next/link";
import type { ReactElement } from "react";
import type { Messages } from "@/i18n/messages";
import { getLanguage, getMessages } from "@/i18n/server";
import type { EventItemRow } from "@/lib/database.types";
import type { VendorType } from "@/lib/vendor-types";
import { groupByType } from "@/utils/group-by-type";
import { itemLabel } from "@/utils/item-label";
import { RemoveItem } from "../remove-item";

interface PartyPlanProps {
  readonly eventId: string;
  readonly items: ReadonlyArray<EventItemRow>;
  readonly types: ReadonlyArray<VendorType>;
  /** Ideas with payments, which can be cancelled but not removed. */
  readonly paidItemIds: ReadonlySet<string>;
}

export async function PartyPlan({ eventId, items, types, paidItemIds }: PartyPlanProps): Promise<ReactElement> {
  const [language, t] = await Promise.all([getLanguage(), getMessages()]);
  const { plan } = t.party;
  const addIdeas = (
    <Link href={`/events/${eventId}/add`} className="btn">
      {plan.addIdeas}
    </Link>
  );
  return (
    <section aria-labelledby="plan-heading">
      <h2 id="plan-heading" className="text-2xl font-semibold">
        {plan.title}
      </h2>
      {items.length === 0 ? (
        <div className="mt-3 rounded-xl border-2 border-dashed border-line px-4 py-12 text-center">
          <p className="mb-4 text-muted">{plan.empty}</p>
          {addIdeas}
        </div>
      ) : (
        <>
          <div className="card mt-3 mb-4 grid gap-4">
            {groupByType(items, types).map((group) => (
              <PlanGroup
                key={group.type?.id ?? "untyped"}
                label={group.type?.name[language] ?? t.vendors.type.untyped}
                items={group.items}
                paidItemIds={paidItemIds}
                t={t}
              />
            ))}
          </div>
          {addIdeas}
        </>
      )}
    </section>
  );
}

interface PlanGroupProps {
  readonly label: string;
  readonly items: ReadonlyArray<EventItemRow>;
  readonly paidItemIds: ReadonlySet<string>;
  readonly t: Messages;
}

function PlanGroup({ label, items, paidItemIds, t }: PlanGroupProps): ReactElement {
  return (
    <div>
      <h3 className="text-sm font-medium break-words text-muted">{label}</h3>
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-1">
            <span className="min-w-0 break-words">{itemLabel(item, t)}</span>
            {paidItemIds.has(item.id) ? (
              <span className="max-w-[50%] py-2 text-right text-sm text-muted">{t.payments.hasPayments}</span>
            ) : (
              <RemoveItem table="event_items" id={item.id} name={itemLabel(item, t)} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
