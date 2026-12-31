"use client";

import type { ReactElement } from "react";
import { removeAgreedItem } from "@/app/events/agreed-item-actions";
import { useEditAgreedItem } from "@/hooks/use-edit-agreed-item";
import { useMessages } from "@/i18n/client";
import type { AgreedItemRow } from "@/lib/database.types";
import type { PartyGuests } from "@/utils/guest-count";
import { ConfirmDelete } from "../contacts/confirm-delete";
import { AgreedItemForm } from "./agreed-item-form";

interface EditAgreedItemProps {
  readonly item: AgreedItemRow;
  readonly currency: string;
  readonly guests: PartyGuests;
  /** Called after saving or cancelling. */
  readonly onClose: () => void;
}

/** Changes an item or removes it. */
export function EditAgreedItem({ item, currency, guests, onClose }: EditAgreedItemProps): ReactElement {
  const { agreed: t, common } = useMessages();
  const { mutate, isPending, isError } = useEditAgreedItem(item.id);
  const remove = common.removeNamed(item.description);
  return (
    <div className="grid gap-4">
      <AgreedItemForm
        saved={item}
        currency={currency}
        guests={guests}
        isSaving={isPending}
        hasFailed={isError}
        onSave={(form) => mutate(form, { onSuccess: onClose })}
        onCancel={onClose}
      />
      <div className="border-t border-line pt-2">
        <ConfirmDelete
          action={removeAgreedItem.bind(null, item.id)}
          question={t.confirmRemove(item.description)}
          label={remove}
          text={remove}
        />
      </div>
    </div>
  );
}
