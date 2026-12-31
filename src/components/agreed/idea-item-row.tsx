"use client";

import type { ReactElement } from "react";
import { useItemText } from "@/hooks/use-item-text";
import { useMessages } from "@/i18n/client";
import type { AgreedItemRow } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";
import { itemTotal } from "@/utils/agreed-items";
import type { PartyGuests } from "@/utils/guest-count";

interface IdeaItemRowProps {
  readonly item: AgreedItemRow;
  readonly currency: string;
  readonly guests: PartyGuests;
}

/** An item with its quantity, its price and what it costs in total. */
export function IdeaItemRow({ item, currency, guests }: IdeaItemRowProps): ReactElement {
  const { agreed: t } = useMessages();
  const text = useItemText(currency, guests);
  const isKnown = itemTotal(item, guests) !== null;
  return (
    <span className="flex w-full items-start justify-between gap-3 text-left">
      <span className="min-w-0 flex-1">
        <span className="block break-words">{item.description}</span>
        <span className="block text-sm break-words text-muted tabular-nums">{text.amounts(item)}</span>
        {item.deposit > 0 && (
          <span className="block text-sm text-muted">{t.depositOf(formatMoney(item.deposit, currency))}</span>
        )}
      </span>
      <span className={isKnown ? "shrink-0 tabular-nums" : "max-w-32 text-right text-sm text-muted"}>{text.total(item)}</span>
    </span>
  );
}
