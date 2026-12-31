"use client";

import type { ReactElement } from "react";
import type { ItemDraft } from "@/hooks/use-item-draft";
import { useMessages } from "@/i18n/client";
import type { ItemPriceKind } from "@/utils/item-pricing";
import { RangeFields } from "../vendors/range-fields";
import { ItemQuantity } from "./item-quantity";

interface ItemPricingFieldsProps {
  readonly draft: ItemDraft;
  readonly currency: string;
  readonly onChange: (changes: Partial<ItemDraft>) => void;
}

const KINDS: ReadonlyArray<ItemPriceKind> = ["item", "guest", "range"];
const AMOUNT = { className: "input w-full", type: "number", inputMode: "decimal", min: "0", max: "9999999999", step: "0.01" } as const;

/** What an item costs: each one, each guest, or by group size. `readItemPrice` reads what it submits. */
export function ItemPricingFields({ draft, currency, onChange }: ItemPricingFieldsProps): ReactElement {
  const { agreed: t, vendors } = useMessages();
  const { kind, price, quantity, adult, kid, rows } = draft;
  return (
    <fieldset className="grid min-w-0 gap-3">
      <legend className="text-sm font-medium">{vendors.pricing.label}</legend>
      <div className="flex flex-wrap gap-x-5">
        {KINDS.map((option) => (
          <label key={option} className="flex min-h-11 min-w-11 cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="price_kind"
              value={option}
              checked={kind === option}
              onChange={() => onChange({ kind: option })}
              className="size-5 shrink-0 accent-accent"
            />
            {t.kind[option]}
          </label>
        ))}
      </div>
      {kind === "item" && (
        <>
          <label className="field">
            {t.price(currency)}
            <input {...AMOUNT} name="price" value={price} placeholder={t.priceHint} onChange={(e) => onChange({ price: e.target.value })} />
          </label>
          <ItemQuantity value={quantity} onChange={(next) => onChange({ quantity: next })} />
        </>
      )}
      {kind === "guest" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field min-w-0">
            {t.adultPrice(currency)}
            <input
              {...AMOUNT}
              name="adult_price"
              value={adult}
              required={kid !== ""}
              onChange={(e) => onChange({ adult: e.target.value })}
            />
          </label>
          <label className="field min-w-0">
            {t.kidPrice(currency)}
            <input {...AMOUNT} name="kid_price" value={kid} placeholder={t.kidHint} onChange={(e) => onChange({ kid: e.target.value })} />
          </label>
        </div>
      )}
      {kind === "range" && <RangeFields rows={rows} onChange={(next) => onChange({ rows: next })} />}
    </fieldset>
  );
}
