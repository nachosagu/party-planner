"use client";

import type { ReactElement, ReactNode } from "react";
import { useMessages } from "@/i18n/client";
import { PricingFields } from "./pricing-fields";
import { TypeInput } from "./type-input";

interface OfferFieldsProps {
  readonly showTypeError: boolean;
  readonly showPricingError: boolean;
  /** Goes before the price, for a vendor whose currency isn't known yet. */
  readonly children?: ReactNode;
}

/** Something a vendor offers: what it is, its type and its price. */
export function OfferFields({ showTypeError, showPricingError, children }: OfferFieldsProps): ReactElement {
  const { form: t } = useMessages().vendors;
  return (
    <>
      <label className="field">
        {t.offer}
        <input className="input" name="offer" placeholder={t.offerHint} maxLength={100} pattern=".*\S.*" required />
      </label>
      <TypeInput showError={showTypeError} />
      {children}
      <PricingFields showError={showPricingError} />
    </>
  );
}
