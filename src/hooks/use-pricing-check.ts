"use client";

import { useState, type FormEvent } from "react";
import { readPricing } from "@/utils/pricing";

interface PricingCheck {
  readonly showPricingError: boolean;
  /** Stops a form with `PricingFields` from being sent while its prices make no sense. */
  readonly checkPricing: (event: FormEvent<HTMLFormElement>) => void;
}

export function usePricingCheck(): PricingCheck {
  const [showPricingError, setShowPricingError] = useState(false);
  return {
    showPricingError,
    checkPricing(event) {
      const isInvalid = readPricing(new FormData(event.currentTarget)) === "invalid";
      setShowPricingError(isInvalid);
      if (isInvalid) event.preventDefault();
    },
  };
}
