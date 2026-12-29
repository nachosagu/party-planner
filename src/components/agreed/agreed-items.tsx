"use client";

import { useState, type ReactElement } from "react";
import { useAddAgreedItem } from "@/hooks/use-add-agreed-item";
import { useMessages } from "@/i18n/client";
import type { AgreedItemRow } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";
import { agreedDeposit, agreedPrice, missingPrices } from "@/utils/agreed-items";
import { AgreedItemEntry } from "./agreed-item-entry";
import { AgreedItemForm } from "./agreed-item-form";

interface AgreedItemsProps {
  readonly item: { readonly id: string; readonly eventId: string; readonly label: string };
  readonly currency: string;
  readonly agreed: ReadonlyArray<AgreedItemRow>;
  /** Starts unfolded when there are items. */
  readonly showsItems?: boolean;
}

/** What is planned for an idea or agreed on with its vendor, with a form to add more. */
export function AgreedItems({ item, currency, agreed, showsItems = false }: AgreedItemsProps): ReactElement {
  const { agreed: t, party } = useMessages();
  // Only at first, so that adding or removing items never folds it.
  const [startsOpen] = useState(showsItems && agreed.length > 0);
  const [isAdding, setIsAdding] = useState(false);
  const { mutate, isPending, isError, reset } = useAddAgreedItem(item.eventId, item.id);
  const money = (amount: number): string => formatMoney(amount, currency);
  const price = agreedPrice(agreed);
  const deposit = agreedDeposit(agreed);
  const missing = missingPrices(agreed);
  const summary = [
    ...(price === null ? [] : [money(price)]),
    ...(missing > 0 ? [party.decide.unpriced(missing)] : []),
    ...(deposit > 0 ? [t.inDeposits(money(deposit))] : []),
  ].join(" · ");
  const close = (): void => {
    reset();
    setIsAdding(false);
  };
  return (
    <details open={startsOpen} aria-label={t.titleOf(item.label)}>
      <summary className="min-h-11 cursor-pointer py-3 text-sm">
        <span className="underline">{t.title}</span>
        {summary && <span className="ml-2 text-muted">{summary}</span>}
      </summary>
      {agreed.length === 0 ? (
        <p className="text-sm text-muted">{t.hint}</p>
      ) : (
        <ul className="divide-y divide-line">
          {agreed.map((entry) => (
            <AgreedItemEntry key={entry.id} item={entry} currency={currency} />
          ))}
        </ul>
      )}
      {isAdding ? (
        <AgreedItemForm
          currency={currency}
          isSaving={isPending}
          hasFailed={isError}
          onSave={(form) => mutate(form, { onSuccess: close })}
          onCancel={close}
        />
      ) : (
        <button type="button" className="btn-secondary my-3" onClick={() => setIsAdding(true)}>
          {t.add}
        </button>
      )}
    </details>
  );
}
