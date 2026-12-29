"use client";

import { useState, type FormEvent, type ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import type { AgreedItemRow } from "@/lib/database.types";
import { MAX_DESCRIPTION_LENGTH, readAgreedItem } from "@/utils/agreed-items";

interface AgreedItemFormProps {
  /** The item to edit. */
  readonly saved?: AgreedItemRow;
  readonly currency: string;
  readonly isSaving: boolean;
  readonly hasFailed: boolean;
  readonly onSave: (form: FormData) => void;
  readonly onCancel: () => void;
}

/** `readAgreedItem` reads what it submits. It doesn't use a form action, because React would clear it after an error. */
export function AgreedItemForm(props: AgreedItemFormProps): ReactElement {
  const { saved, currency, isSaving, hasFailed, onSave, onCancel } = props;
  const { agreed: t, common } = useMessages();
  const [hasDeposit, setHasDeposit] = useState(saved !== undefined && saved.deposit > 0);
  const [isInvalid, setIsInvalid] = useState(false);
  const error = isInvalid ? t.invalid : hasFailed && !isSaving ? t.notSaved : null;
  const amountProps = {
    className: "input w-full", type: "number", inputMode: "decimal", max: "9999999999", step: "0.01",
  } as const;

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const isValid = readAgreedItem(form) !== null;
    setIsInvalid(!isValid);
    if (isValid) onSave(form);
  };

  return (
    <form className="card mt-2 mb-3 grid gap-4" onSubmit={submit}>
      <label className="field">
        {t.description}
        <input
          className="input w-full"
          name="description"
          defaultValue={saved?.description}
          placeholder={t.descriptionHint}
          maxLength={MAX_DESCRIPTION_LENGTH}
          required
        />
      </label>
      <label className="field">
        {t.price(currency)}
        <input {...amountProps} name="price" min="0" defaultValue={saved?.price ?? undefined} placeholder={t.priceHint} />
      </label>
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
            <input {...amountProps} name="deposit" min="0.01" required defaultValue={saved?.deposit || undefined} />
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
