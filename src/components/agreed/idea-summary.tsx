"use client";

import type { ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import type { AgreedItemRow } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";
import { agreedDeposit, agreedPrice, missingPrices } from "@/utils/agreed-items";
import type { PartyGuests } from "@/utils/guest-count";
import { IdeaItemRow } from "./idea-item-row";

interface IdeaSummaryProps {
  readonly label: string;
  readonly currency: string;
  readonly guests: PartyGuests;
  readonly agreed: ReadonlyArray<AgreedItemRow>;
  /** What it is expected to cost, used while it has no items. */
  readonly estimate: number | null;
}

/** The items of an idea, with what they add up to at the bottom. */
export function IdeaSummary({ label, currency, guests, agreed, estimate }: IdeaSummaryProps): ReactElement {
  const { agreed: t, party } = useMessages();
  const total = agreed.length === 0 ? estimate : agreedPrice(agreed, guests);
  const [missing, deposit] = [missingPrices(agreed, guests), agreedDeposit(agreed)];
  const notes = [
    ...(missing > 0 ? [party.decide.unpriced(missing)] : []),
    ...(deposit > 0 ? [t.inDeposits(formatMoney(deposit, currency))] : []),
  ];
  return (
    <>
      {agreed.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {agreed.map((item) => (
            <li key={item.id} className="py-2">
              <IdeaItemRow item={item} currency={currency} guests={guests} />
            </li>
          ))}
        </ul>
      )}
      <div className="border-t border-line pt-2">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-muted">{t.countOf(agreed.length)}</span>
          <output
            className={total === null ? "text-sm text-muted" : "font-semibold tabular-nums"}
            aria-label={t.totalFor(label)}
          >
            {total === null ? t.noPrice : formatMoney(total, currency)}
          </output>
        </div>
        {notes.length > 0 && <p className="text-sm text-muted">{notes.join(" · ")}</p>}
      </div>
    </>
  );
}
