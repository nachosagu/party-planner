"use client";

import type { ReactElement, ReactNode } from "react";
import { useMessages } from "@/i18n/client";
import { TypeInput } from "./type-input";

interface OfferFieldsProps {
  readonly showTypeError: boolean;
  /** Goes next to the price, for a vendor whose currency isn't known yet. */
  readonly children?: ReactNode;
}

/** Something a vendor offers: what it is, its type and its price. */
export function OfferFields({ showTypeError, children }: OfferFieldsProps): ReactElement {
  const { form: t } = useMessages().vendors;
  return (
    <>
      <label className="field">
        {t.offer}
        <input className="input" name="offer" placeholder={t.offerHint} maxLength={100} pattern=".*\S.*" required />
      </label>
      <TypeInput showError={showTypeError} />
      <div className="flex items-end gap-3">
        <label className="field min-w-0 flex-1">
          {t.priceFrom}
          <input
            className="input w-full"
            type="number"
            inputMode="decimal"
            name="price_from"
            min="0"
            max="9999999999"
            step="0.01"
          />
        </label>
        {children}
      </div>
    </>
  );
}
