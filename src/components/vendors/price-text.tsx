"use client";

import type { ReactElement } from "react";
import { useLanguage, useMessages } from "@/i18n/client";
import { formatMoney } from "@/lib/format";
import type { Pricing } from "@/utils/pricing";

interface PriceTextProps {
  readonly pricing: Pricing | null;
  /** Only known for things added before there was exact pricing. */
  readonly priceFrom?: number | null;
  readonly currency: string;
}

/** What a vendor asks for something, in one line or one per group size. */
export function PriceText({ pricing, priceFrom = null, currency }: PriceTextProps): ReactElement | null {
  const language = useLanguage();
  const { from: startingAt, pricing: t } = useMessages().vendors;
  const money = (amount: number): string => formatMoney(amount, currency, language);

  if (pricing === null) return priceFrom === null ? null : <span>{startingAt(money(priceFrom))}</span>;
  if (pricing.kind === "item") return <span>{t.each(money(pricing.price))}</span>;
  if (pricing.kind === "person") return <span>{t.perPerson(money(pricing.price))}</span>;
  return (
    <>
      {pricing.ranges.map(({ from, to, price }) => (
        <span key={from} className="block">
          {t.forSize(money(price), from, to)}
        </span>
      ))}
    </>
  );
}
