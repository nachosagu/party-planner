"use client";

import { useState, type ReactElement } from "react";
import { removeAgreedItem } from "@/app/events/agreed-item-actions";
import { useEditAgreedItem } from "@/hooks/use-edit-agreed-item";
import { useMessages } from "@/i18n/client";
import type { AgreedItemRow } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";
import { ConfirmDelete } from "../contacts/confirm-delete";
import { AgreedItemForm } from "./agreed-item-form";

interface AgreedItemEntryProps {
  readonly item: AgreedItemRow;
  readonly currency: string;
}

export function AgreedItemEntry({ item, currency }: AgreedItemEntryProps): ReactElement {
  const { agreed: t, common } = useMessages();
  const [isEditing, setIsEditing] = useState(false);
  const { mutate, isPending, isError, reset } = useEditAgreedItem(item.id);
  const { id, description, price, deposit } = item;
  const close = (): void => {
    reset();
    setIsEditing(false);
  };
  if (isEditing) {
    return (
      <li>
        <AgreedItemForm
          saved={item}
          currency={currency}
          isSaving={isPending}
          hasFailed={isError}
          onSave={(form) => mutate(form, { onSuccess: close })}
          onCancel={close}
        />
      </li>
    );
  }
  return (
    <li className="py-2">
      <div className="flex justify-between gap-3">
        <span className="min-w-0 break-words">{description}</span>
        <span className={`shrink-0 tabular-nums ${price === null ? "text-muted" : ""}`}>
          {price === null ? t.noPrice : formatMoney(price, currency)}
        </span>
      </div>
      {deposit > 0 && <p className="text-sm text-muted">{t.depositOf(formatMoney(deposit, currency))}</p>}
      <div className="flex flex-wrap gap-x-4">
        <button type="button" className="btn-link" aria-label={common.editNamed(description)} onClick={() => setIsEditing(true)}>
          {common.edit}
        </button>
        <ConfirmDelete
          action={removeAgreedItem.bind(null, id)}
          question={t.confirmRemove(description)}
          label={common.removeNamed(description)}
        />
      </div>
    </li>
  );
}
