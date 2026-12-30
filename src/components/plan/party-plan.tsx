import Link from "next/link";
import type { ReactElement } from "react";
import type { Messages } from "@/i18n/messages";
import { getLanguage, getMessages } from "@/i18n/server";
import type { ItemProposal, PlannedItem } from "@/lib/database.types";
import type { VendorType } from "@/lib/vendor-types";
import { groupByType } from "@/utils/group-by-type";
import { itemLabel } from "@/utils/item-label";
import { AgreedItems } from "../agreed/agreed-items";
import { RemoveItem } from "../remove-item";

interface PartyPlanProps {
  readonly eventId: string;
  readonly currency: string;
  readonly items: ReadonlyArray<PlannedItem>;
  readonly types: ReadonlyArray<VendorType>;
  /** Categories waiting for a moderator in any of the user's parties. */
  readonly proposals: ReadonlyArray<ItemProposal>;
  /** Ideas with payments, which can be cancelled but not removed. */
  readonly paidItemIds: ReadonlySet<string>;
}

export async function PartyPlan(props: PartyPlanProps): Promise<ReactElement> {
  const { eventId, currency, items, types, proposals, paidItemIds } = props;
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
            {groupByType(items, types, proposals).map((group) => (
              <PlanGroup
                key={group.type?.id ?? group.proposal?.id ?? "untyped"}
                label={
                  group.type?.name[language] ??
                  (group.proposal ? t.party.category.waiting(group.proposal.name) : t.vendors.type.untyped)
                }
                items={group.items}
                currency={currency}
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
  readonly currency: string;
  readonly items: ReadonlyArray<PlannedItem>;
  readonly paidItemIds: ReadonlySet<string>;
  readonly t: Messages;
}

function PlanGroup({ label, currency, items, paidItemIds, t }: PlanGroupProps): ReactElement {
  return (
    <div>
      <h3 className="text-sm font-medium break-words text-muted">{label}</h3>
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.id} className="py-1">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 break-words">{itemLabel(item, t)}</span>
              {paidItemIds.has(item.id) ? (
                <span className="max-w-[50%] py-2 text-right text-sm text-muted">{t.payments.hasPayments}</span>
              ) : (
                <RemoveItem
                  table="event_items"
                  id={item.id}
                  name={itemLabel(item, t)}
                  question={
                    item.agreed.length > 0 ? t.agreed.confirmRemoveIdea(itemLabel(item, t), item.agreed.length) : undefined
                  }
                />
              )}
            </div>
            <AgreedItems
              item={{ id: item.id, eventId: item.event_id, label: itemLabel(item, t) }}
              currency={currency}
              agreed={item.agreed}
              showsItems
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
