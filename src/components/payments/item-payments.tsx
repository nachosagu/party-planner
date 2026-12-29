"use client";

import { useState, type ReactElement } from "react";
import { useAddPayment } from "@/hooks/use-add-payment";
import { useUploadAttachments } from "@/hooks/use-upload-attachments";
import { useLanguage, useMessages } from "@/i18n/client";
import { formatMoney } from "@/lib/format";
import { heldDeposit, paidTowardsPrice, paymentCost, sumMoney, type Payment } from "@/utils/payments";
import { PaymentForm } from "./payment-form";
import { PaymentRow } from "./payment-row";
import { UploadStatus } from "./upload-status";

interface ItemPaymentsProps {
  readonly item: {
    readonly id: string;
    readonly eventId: string;
    readonly label: string;
    /** Null when it isn't known, or the idea was cancelled. */
    readonly price: number | null;
  };
  readonly currency: string;
  readonly payments: ReadonlyArray<Payment>;
  readonly knownLabels: ReadonlyArray<string>;
}

/** What was paid for an idea, with a form to add more. */
export function ItemPayments({ item, currency, payments, knownLabels }: ItemPaymentsProps): ReactElement {
  const { payments: t } = useMessages();
  const [isAdding, setIsAdding] = useState(false);
  const { mutate: add, isPending: isSaving, isError, reset } = useAddPayment(item.eventId, item.id);
  const { mutate: upload, isPending: isUploading, data: failed = [], variables: sent } = useUploadAttachments();

  const save = (form: FormData, files: ReadonlyArray<File>): void =>
    add(form, {
      onSuccess: (paymentId) => {
        setIsAdding(false);
        if (files.length > 0) upload({ paymentId, files });
      },
    });

  return (
    <details aria-label={t.titleOf(item.label)}>
      <summary className="min-h-11 cursor-pointer py-3 text-sm">
        <span className="underline">{t.title}</span>
        <PaymentSummary price={item.price} currency={currency} payments={payments} />
      </summary>
      {payments.length > 0 && (
        <ul className="divide-y divide-line">
          {payments.map((payment) => (
            <PaymentRow key={payment.id} payment={payment} currency={currency} knownLabels={knownLabels} />
          ))}
        </ul>
      )}
      <UploadStatus
        isUploading={isUploading}
        failed={failed}
        onRetry={() => sent && upload({ paymentId: sent.paymentId, files: failed })}
      />
      {isAdding ? (
        <PaymentForm
          currency={currency}
          knownLabels={knownLabels}
          isSaving={isSaving}
          hasFailed={isError}
          onSave={save}
          onCancel={() => {
            reset();
            setIsAdding(false);
          }}
        />
      ) : (
        <button type="button" className="btn-secondary mb-3" onClick={() => setIsAdding(true)}>
          {t.add}
        </button>
      )}
    </details>
  );
}

interface PaymentSummaryProps {
  readonly price: number | null;
  readonly currency: string;
  readonly payments: ReadonlyArray<Payment>;
}

function PaymentSummary({ price, currency, payments }: PaymentSummaryProps): ReactElement | null {
  const language = useLanguage();
  const { payments: t } = useMessages();
  if (payments.length === 0) return null;
  const money = (amount: number): string => formatMoney(amount, currency, language);
  const paid = paidTowardsPrice(payments);
  const lost = sumMoney(payments.filter(({ status }) => status === "lost").map(paymentCost));
  const held = sumMoney(payments.map(heldDeposit));
  const parts = [
    ...(paid > 0 ? [price === null ? t.paid(money(paid)) : t.paidOf(money(paid), money(price))] : []),
    ...(lost > 0 ? [t.lostAmount(money(lost))] : []),
    ...(held > 0 ? [t.toGetBack(money(held))] : []),
  ];
  return <span className="ml-2 text-muted">{parts.join(" · ")}</span>;
}
