import type { ReactElement } from "react";
import { getMessages } from "@/i18n/server";
import type { EventRow, PlannedItem } from "@/lib/database.types";
import { guestsOf } from "@/utils/guest-count";
import { itemLabel } from "@/utils/item-label";
import { estimatedCost } from "@/utils/pricing";
import { IdeaItems } from "../agreed/idea-items";
import { RemoveItem } from "../remove-item";

interface IdeaCardProps {
  readonly item: PlannedItem;
  readonly event: EventRow;
  readonly category: string;
  /** Ideas with payments can be cancelled but not removed. */
  readonly hasPayments: boolean;
}

/** An idea with its items and what they cost. Tapping it opens the modal to change them. */
export async function IdeaCard({ item, event, category, hasPayments }: IdeaCardProps): Promise<ReactElement> {
  const t = await getMessages();
  const label = itemLabel(item, t);
  const estimate = estimatedCost(item, event);
  return (
    <li className="card relative grid min-w-0 gap-2">
      <div>
        <p className="text-sm break-words text-muted">{category}</p>
        <h3 className="text-lg font-semibold break-words">{label}</h3>
        {hasPayments && <p className="text-sm text-muted">{t.payments.hasPayments}</p>}
      </div>
      <IdeaItems
        idea={{ id: item.id, eventId: event.id, label }}
        currency={event.currency}
        guests={guestsOf(event)}
        agreed={item.agreed}
        estimate={estimate.status === "known" ? estimate.amount : null}
        actions={
          hasPayments ? undefined : (
            <RemoveItem
              table="event_items"
              id={item.id}
              name={label}
              question={item.agreed.length > 0 ? t.agreed.confirmRemoveIdea(label, item.agreed.length) : undefined}
              text={t.common.removeNamed(label)}
            />
          )
        }
      />
    </li>
  );
}
