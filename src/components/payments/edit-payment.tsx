"use client";

import type { ReactElement } from "react";
import { useEditPayment } from "@/hooks/use-edit-payment";
import type { Payment } from "@/utils/payments";
import { PaymentForm } from "./payment-form";

interface EditPaymentProps {
  readonly payment: Payment;
  readonly currency: string;
  readonly knownLabels: ReadonlyArray<string>;
  readonly onClose: () => void;
}

export function EditPayment({ payment, currency, knownLabels, onClose }: EditPaymentProps): ReactElement {
  const { mutate, isPending, isError } = useEditPayment(payment.id);
  return (
    <PaymentForm
      saved={payment}
      currency={currency}
      knownLabels={knownLabels}
      isSaving={isPending}
      hasFailed={isError}
      onSave={(form) => mutate(form, { onSuccess: onClose })}
      onCancel={onClose}
    />
  );
}
