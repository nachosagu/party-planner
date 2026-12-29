"use client";

import { useState, type FormEvent, type ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import type { PaymentMethod } from "@/lib/database.types";
import { fileProblems } from "@/utils/file-problems";
import { FILE_TYPES, readPayment, type Payment, type PaymentError } from "@/utils/payments";
import { CommissionFields } from "./commission-fields";
import { LabelInput } from "./label-input";

interface PaymentFormProps {
  /** The payment to edit. Its files are not part of the form. */
  readonly saved?: Payment;
  readonly currency: string;
  readonly knownLabels: ReadonlyArray<string>;
  readonly isSaving: boolean;
  readonly hasFailed: boolean;
  readonly onSave: (form: FormData, files: ReadonlyArray<File>) => void;
  readonly onCancel: () => void;
}

const METHODS: ReadonlyArray<PaymentMethod> = ["cash", "transfer"];

/** Today where the user is, such as "2026-12-01". */
function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** `readPayment` reads what it submits. It doesn't use a form action, because React would clear it after an error. */
export function PaymentForm(props: PaymentFormProps): ReactElement {
  const { saved, currency, knownLabels, isSaving, hasFailed, onSave, onCancel } = props;
  const messages = useMessages();
  const { common, payments: t } = messages;
  const [amount, setAmount] = useState(saved ? String(saved.amount) : "");
  const [hasDeposit, setHasDeposit] = useState(saved !== undefined && saved.deposit > 0);
  const [files, setFiles] = useState<ReadonlyArray<File>>([]);
  const [problems, setProblems] = useState<ReadonlyArray<string>>([]);
  const errors = problems.length === 0 && hasFailed && !isSaving ? [t.notSaved] : problems;

  const messageFor: Readonly<Record<PaymentError, string>> = {
    invalid: t.invalid,
    deposit: t.deposit.tooBig,
    returned: t.deposit.tooSmall,
  };

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = readPayment(form, saved?.deposit_returned ?? 0);
    const wrong = read.ok ? [] : [messageFor[read.error]];
    const found = [...wrong, ...fileProblems(files, messages)];
    setProblems(found);
    if (found.length === 0) onSave(form, files);
  };

  return (
    <form className="card mt-2 grid gap-4" onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="field">
          {t.amount(currency)}
          <input
            className="input w-full"
            type="number"
            inputMode="decimal"
            name="amount"
            min="0.01"
            max="9999999999"
            step="0.01"
            required
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <label className="field">
          {t.date}
          <input className="input w-full min-w-0" type="date" name="paid_on" defaultValue={saved?.paid_on ?? today()} required />
        </label>
      </div>
      <fieldset className="min-w-0">
        <legend className="text-sm font-medium">{t.how}</legend>
        <div className="flex flex-wrap gap-x-5">
          {METHODS.map((method) => (
            <label key={method} className="flex min-h-11 min-w-11 cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="method"
                value={method}
                defaultChecked={method === (saved?.method ?? "cash")}
                className="size-5 shrink-0 accent-accent"
              />
              {t.method[method]}
            </label>
          ))}
        </div>
      </fieldset>
      <CommissionFields saved={saved} />
      <div className="grid gap-2">
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            name="has_deposit"
            checked={hasDeposit}
            onChange={(event) => setHasDeposit(event.target.checked)}
            className="size-5 shrink-0 accent-accent"
          />
          {t.deposit.includes}
        </label>
        <p className="text-sm text-muted">{t.deposit.hint}</p>
        {hasDeposit && (
          <label className="field">
            {t.deposit.amount}
            <input
              className="input w-full"
              type="number"
              inputMode="decimal"
              name="deposit"
              min="0.01"
              max="9999999999"
              step="0.01"
              required
              defaultValue={saved?.deposit || amount}
            />
          </label>
        )}
      </div>
      <LabelInput known={knownLabels} saved={saved?.labels} />
      {!saved && (
        <div className="grid gap-1.5">
          <label className="field">
            {t.receipts}
            <input
              className="input w-full min-w-0"
              type="file"
              multiple
              accept={FILE_TYPES.join(",")}
              onChange={(event) => setFiles([...(event.target.files ?? [])])}
            />
          </label>
          <p className="text-sm text-muted">{t.receiptsHint}</p>
        </div>
      )}
      {errors.length > 0 && (
        <div role="alert" className="text-danger">
          {errors.map((error) => (
            <p key={error} className="break-words">
              {error}
            </p>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-4">
        <button type="submit" className="btn" disabled={isSaving} aria-busy={isSaving}>
          {saved ? t.saveChanges : t.save}
        </button>
        <button type="button" className="btn-link" onClick={onCancel}>
          {common.cancel}
        </button>
      </div>
    </form>
  );
}
