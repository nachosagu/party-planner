"use client";

import type { ReactElement } from "react";
import { usePricingCheck } from "@/hooks/use-pricing-check";
import { useTypeCheck } from "@/hooks/use-type-check";
import { useMessages } from "@/i18n/client";
import { CURRENCIES, DEFAULT_CURRENCY } from "@/lib/format";
import { SubmitButton } from "../submit-button";
import { OfferFields } from "./offer-fields";

interface VendorFormProps {
  readonly action: (form: FormData) => Promise<void>;
}

export function VendorForm({ action }: VendorFormProps): ReactElement {
  const { form: t } = useMessages().vendors;
  const { showTypeError, checkType } = useTypeCheck();
  const { showPricingError, checkPricing } = usePricingCheck();
  return (
    <form
      action={action}
      onSubmit={(event) => {
        checkType(event);
        checkPricing(event);
      }}
      className="grid gap-4"
    >
      <label className="field">
        {t.name}
        <input className="input" name="name" maxLength={100} pattern=".*\S.*" required />
      </label>
      <label className="field">
        {t.city}
        <input className="input" name="city" maxLength={100} pattern=".*\S.*" autoComplete="address-level2" required />
      </label>
      <label className="field">
        {t.phone}
        <input className="input" type="tel" name="phone" maxLength={50} pattern="\s*\+?[\d \(\)\.\-]{5,}" />
      </label>
      <div>
        <label className="field">
          {t.email}
          <input className="input" type="email" name="email" maxLength={320} aria-describedby="contact-hint" />
        </label>
        <p id="contact-hint" className="mt-1 text-sm text-muted">
          {t.contactHint}
        </p>
      </div>
      <OfferFields showTypeError={showTypeError} showPricingError={showPricingError}>
        <label className="field">
          {t.currency}
          <select className="input" name="currency" defaultValue={DEFAULT_CURRENCY}>
            {CURRENCIES.map((currency) => (
              <option key={currency}>{currency}</option>
            ))}
          </select>
        </label>
      </OfferFields>
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input type="checkbox" name="is_store" className="size-5 shrink-0 accent-accent" />
        {t.isStore}
      </label>
      <SubmitButton className="btn justify-self-start">{t.submit}</SubmitButton>
    </form>
  );
}
