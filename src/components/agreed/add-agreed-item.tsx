"use client";

import type { ReactElement } from "react";
import { useAddAgreedItem } from "@/hooks/use-add-agreed-item";
import type { PartyGuests } from "@/utils/guest-count";
import { AgreedItemForm } from "./agreed-item-form";

interface AddAgreedItemProps {
  readonly eventId: string;
  readonly itemId: string;
  readonly currency: string;
  readonly guests: PartyGuests;
  /** Called after saving or cancelling. */
  readonly onClose: () => void;
}

export function AddAgreedItem({ eventId, itemId, currency, guests, onClose }: AddAgreedItemProps): ReactElement {
  const { mutate, isPending, isError } = useAddAgreedItem(eventId, itemId);
  return (
    <AgreedItemForm
      currency={currency}
      guests={guests}
      isSaving={isPending}
      hasFailed={isError}
      onSave={(form) => mutate(form, { onSuccess: onClose })}
      onCancel={onClose}
    />
  );
}
