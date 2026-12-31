"use client";

import { useState, type FormEvent, type ReactElement } from "react";
import { useItemDraft } from "@/hooks/use-item-draft";
import { useItemText } from "@/hooks/use-item-text";
import { useMessages } from "@/i18n/client";
import type { AgreedItemRow } from "@/lib/database.types";
import { itemTotal, MAX_DESCRIPTION_LENGTH, readAgreedItem, unpricedReason } from "@/utils/agreed-items";
import type { PartyGuests } from "@/utils/guest-count";
import { ItemPricingFields } from "./item-pricing-fields";

interface AgreedItemFormProps {
  /** The item to edit. */
  readonly saved?: AgreedItemRow;
  readonly currency: string;
  readonly guests: PartyGuests;
  readonly isSaving: boolean;
  readonly hasFailed: boolean;
  readonly onSave: (form: FormData) => void;
  readonly onCancel: () => void;
}

/** `readAgreedItem` reads what it submits. It doesn't use a form action, because React would clear it after an error. */
export function AgreedItemForm(props: AgreedItemFormProps): ReactElement {
  const { saved, currency, guests, isSaving, hasFailed, onSave, onCancel } = props;
  const { agreed: t, common, vendors } = useMessages();
  const { draft, change, preview } = useItemDraft(saved);
  const text = useItemText(currency, guests);
  const [hasDeposit, setHasDeposit] = useState(saved !== undefined && saved.deposit > 0);
  const [isInvalid, setIsInvalid] = useState(false);
  const invalid = draft.kind === "range" && preview === null ? vendors.pricing.invalid : t.invalid;
  const error = isInvalid ? invalid : hasFailed && !isSaving ? t.notSaved : null;

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const isValid = readAgreedItem(form) !== null;
    setIsInvalid(!isValid);
    if (isValid) onSave(form);
  };

  const cost = (): string => {
    if (preview === null || unpricedReason(preview, guests) === "no_price") return "";
    return itemTotal(preview, guests) === null ? text.total(preview) : `${text.amounts(preview)} = ${text.total(preview)}`;
  };

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <label className="field">
        {t.description}
        <input
          className="input w-full"
          name="description"
          defaultValue={saved?.description}
          placeholder={t.descriptionHint}
          maxLength={MAX_DESCRIPTION_LENGTH}
          autoFocus
          required
        />
      </label>
      <ItemPricingFields draft={draft} currency={currency} onChange={change} />
      <p role="status" className="font-medium break-words tabular-nums empty:hidden">
        {cost()}
      </p>
      <div className="grid gap-2">
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            name="has_deposit"
            checked={hasDeposit}
            onChange={(event) => setHasDeposit(event.target.checked)}
            className="size-5 shrink-0 accent-accent"
          />
          {t.hasDeposit}
        </label>
        <p className="text-sm text-muted">{t.depositHint}</p>
        {hasDeposit && (
          <label className="field">
            {t.deposit(currency)}
            <input
              className="input w-full"
              type="number"
              inputMode="decimal"
              name="deposit"
              min="0.01"
              max="9999999999"
              step="0.01"
              required
              defaultValue={saved?.deposit || undefined}
            />
          </label>
        )}
      </div>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-4">
        <button type="submit" className="btn" disabled={isSaving} aria-busy={isSaving}>
          {t.save}
        </button>
        <button type="button" className="btn-link" onClick={onCancel}>
          {common.cancel}
        </button>
      </div>
    </form>
  );
}
