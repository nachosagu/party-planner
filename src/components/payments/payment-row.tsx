"use client";

import { useState, type ReactElement } from "react";
import { removePayment, setPaymentStatus, undoDepositReturned } from "@/app/events/payment-actions";
import { useLanguage, useMessages } from "@/i18n/client";
import { formatDay, formatMoney } from "@/lib/format";
import { heldDeposit, type Payment } from "@/utils/payments";
import { ConfirmDelete } from "../contacts/confirm-delete";
import { SubmitButton } from "../submit-button";
import { AttachmentList } from "./attachment-list";
import { EditPayment } from "./edit-payment";
import { DepositForm } from "./deposit-form";

interface PaymentRowProps {
  readonly payment: Payment;
  readonly currency: string;
  readonly knownLabels: ReadonlyArray<string>;
}

export function PaymentRow({ payment, currency, knownLabels }: PaymentRowProps): ReactElement {
  const language = useLanguage();
  const { payments: t } = useMessages();
  const [isEditing, setIsEditing] = useState(false);
  const { id, amount, commission, commission_by, method, paid_on, labels, deposit, deposit_returned, status } = payment;
  const isLost = status === "lost";
  const money = (value: number): string => formatMoney(value, currency, language);
  if (isEditing) {
    return (
      <li className="py-3">
        <EditPayment payment={payment} currency={currency} knownLabels={knownLabels} onClose={() => setIsEditing(false)} />
      </li>
    );
  }
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-x-3">
        <span className={`font-medium tabular-nums ${isLost ? "text-muted line-through" : ""}`}>{money(amount)}</span>
        {isLost && <strong className="text-sm text-danger">{t.lost}</strong>}
        <span className="text-sm text-muted">
          {t.method[method]} · {formatDay(paid_on, language)}
        </span>
      </div>
      {commission > 0 && (
        <p className="text-sm text-muted">
          {commission_by ? t.commissionBy(money(commission), t.source[commission_by]) : t.commissionOf(money(commission))}
        </p>
      )}
      {labels.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-2">
          {labels.map((label) => (
            <span key={label} className="max-w-full rounded-full border border-line px-2.5 py-0.5 text-sm break-words">
              {label}
            </span>
          ))}
        </div>
      )}
      {heldDeposit(payment) > 0 && (
        <div className="mt-2">
          <p className="text-sm font-medium">{t.deposit.held(money(deposit))}</p>
          <DepositForm paymentId={id} deposit={deposit} />
        </div>
      )}
      {deposit_returned !== null && (
        <form action={undoDepositReturned.bind(null, id)} className="flex flex-wrap items-center gap-x-3">
          <p className="text-sm">{t.deposit.returned(money(deposit_returned), money(deposit))}</p>
          <SubmitButton className="btn-link">{t.deposit.undo}</SubmitButton>
        </form>
      )}
      <AttachmentList id={id} attachments={payment.attachments} />
      <div className="flex flex-wrap gap-x-4">
        <button type="button" className="btn-link" onClick={() => setIsEditing(true)}>
          {t.edit}
        </button>
        {/* A payment that is only a deposit comes back or not, so there is nothing else to lose. */}
        {(isLost || deposit < amount) && (
          <form action={setPaymentStatus.bind(null, id, isLost ? "paid" : "lost")}>
            <SubmitButton className="btn-link">{isLost ? t.notLost : t.markLost}</SubmitButton>
          </form>
        )}
        <ConfirmDelete action={removePayment.bind(null, id)} question={t.confirmRemove} label={t.remove} text={t.remove} />
      </div>
    </li>
  );
}
