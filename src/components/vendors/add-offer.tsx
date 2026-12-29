"use client";

import { useState, type ReactElement } from "react";
import { useAddOffer } from "@/hooks/use-add-offer";
import { usePricingCheck } from "@/hooks/use-pricing-check";
import { useTypeCheck } from "@/hooks/use-type-check";
import { useMessages } from "@/i18n/client";
import { SubmitButton } from "../submit-button";
import { OfferFields } from "./offer-fields";

/** Lets anyone add something else the vendor offers. */
export function AddOffer({ vendorId }: { readonly vendorId: string }): ReactElement {
  const { page } = useMessages().vendors;
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>
        {page.addOffer}
      </button>
    );
  }
  return <OfferForm vendorId={vendorId} onClose={() => setOpen(false)} />;
}

interface OfferFormProps {
  readonly vendorId: string;
  readonly onClose: () => void;
}

function OfferForm({ vendorId, onClose }: OfferFormProps): ReactElement {
  const { common, vendors } = useMessages();
  const { mutateAsync } = useAddOffer(vendorId);
  const { showTypeError, checkType } = useTypeCheck();
  const { showPricingError, checkPricing } = usePricingCheck();
  const [isRepeated, setRepeated] = useState(false);
  return (
    <form
      className="card grid gap-4"
      onSubmit={(event) => {
        checkType(event);
        checkPricing(event);
      }}
      action={async (form) => {
        const result = await mutateAsync(form);
        if (result === "added") onClose();
        else setRepeated(true);
      }}
    >
      <OfferFields showTypeError={showTypeError} showPricingError={showPricingError} />
      {isRepeated && (
        <p role="alert" className="text-danger">
          {vendors.page.repeatedOffer}
        </p>
      )}
      <div className="flex gap-4">
        <SubmitButton className="btn">{vendors.page.saveOffer}</SubmitButton>
        <button type="button" className="btn-link" onClick={onClose}>
          {common.cancel}
        </button>
      </div>
    </form>
  );
}
