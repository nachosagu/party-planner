"use client";

import { useState, type ReactElement } from "react";
import { usePricingCheck } from "@/hooks/use-pricing-check";
import { useSetPricing } from "@/hooks/use-set-pricing";
import { useMessages } from "@/i18n/client";
import type { VendorOfferRow } from "@/lib/database.types";
import { SubmitButton } from "../submit-button";
import { PriceText } from "./price-text";
import { PricingFields } from "./pricing-fields";

interface OfferItemProps {
  readonly offer: Pick<VendorOfferRow, "id" | "name" | "pricing" | "price_from">;
  readonly typeName: string;
  /** The type that waits for a moderator, for whoever proposed it. */
  readonly proposedType?: string | undefined;
  readonly currency: string;
  readonly canEdit: boolean;
}

export function OfferItem({ offer, typeName, proposedType, currency, canEdit }: OfferItemProps): ReactElement {
  const { type, pricing: t } = useMessages().vendors;
  const [editing, setEditing] = useState(false);
  const { name, pricing, price_from } = offer;
  const hasPrice = pricing !== null || price_from !== null;
  return (
    <li className="py-3">
      <div className="flex justify-between gap-3">
        <div className="min-w-0 break-words">
          <p>{name}</p>
          <p className="text-sm text-muted">{typeName}</p>
          {proposedType && <p className="text-sm text-muted">{type.waiting(proposedType)}</p>}
        </div>
        <p className="max-w-[60%] shrink-0 text-right text-muted">
          <PriceText pricing={pricing} priceFrom={price_from} currency={currency} />
        </p>
      </div>
      {canEdit && !editing && (
        <button
          type="button"
          className="btn-link"
          aria-label={hasPrice ? t.editOf(name) : t.addTo(name)}
          onClick={() => setEditing(true)}
        >
          {hasPrice ? t.edit : t.add}
        </button>
      )}
      {editing && <PricingForm offer={offer} onClose={() => setEditing(false)} />}
    </li>
  );
}

interface PricingFormProps {
  readonly offer: OfferItemProps["offer"];
  readonly onClose: () => void;
}

function PricingForm({ offer, onClose }: PricingFormProps): ReactElement {
  const { common, vendors } = useMessages();
  const { mutateAsync } = useSetPricing(offer.id);
  const { showPricingError, checkPricing } = usePricingCheck();
  return (
    <form
      className="card mt-2 grid gap-4"
      onSubmit={checkPricing}
      action={async (form) => {
        await mutateAsync(form);
        onClose();
      }}
    >
      <PricingFields saved={offer.pricing} showError={showPricingError} />
      <div className="flex gap-4">
        <SubmitButton className="btn">{vendors.pricing.save}</SubmitButton>
        <button type="button" className="btn-link" onClick={onClose}>
          {common.cancel}
        </button>
      </div>
    </form>
  );
}
