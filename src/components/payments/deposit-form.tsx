"use client";

import type { ReactElement } from "react";
import { setDepositReturned } from "@/app/events/payment-actions";
import { useMessages } from "@/i18n/client";
import { SubmitButton } from "../submit-button";

interface DepositFormProps {
  readonly paymentId: string;
  readonly deposit: number;
}

/** Closes a security deposit. The amount can be lowered when the vendor kept a part. */
export function DepositForm({ paymentId, deposit }: DepositFormProps): ReactElement {
  const { deposit: t } = useMessages().payments;
  return (
    <form action={setDepositReturned.bind(null, paymentId)} className="flex flex-wrap gap-2 py-2">
      <input
        className="input w-32 min-w-0"
        type="number"
        inputMode="decimal"
        name="returned"
        min="0"
        max={deposit}
        step="0.01"
        required
        defaultValue={deposit}
        aria-label={t.returnedAmount}
      />
      <SubmitButton className="btn-secondary">{t.gotBack}</SubmitButton>
    </form>
  );
}
