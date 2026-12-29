"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import type { Pricing, PricingKind } from "@/utils/pricing";
import { RangeFields, type RangeRow } from "./range-fields";

interface PricingFieldsProps {
  readonly saved?: Pricing | null;
  /** True after trying to save prices that make no sense. */
  readonly showError: boolean;
}

const KINDS: ReadonlyArray<PricingKind> = ["item", "person", "range"];
const NO_ROWS: ReadonlyArray<RangeRow> = [{ id: 0, from: "", to: "", price: "" }];

const savedRows = (saved: Pricing | null): ReadonlyArray<RangeRow> =>
  saved?.kind === "range"
    ? saved.ranges.map(({ from, to, price }, id) => ({ id, from: String(from), to: String(to), price: String(price) }))
    : NO_ROWS;

/** How something is priced, and its prices. `readPricing` reads what it submits. */
export function PricingFields({ saved = null, showError }: PricingFieldsProps): ReactElement {
  const { pricing: t } = useMessages().vendors;
  const [kind, setKind] = useState<PricingKind>(saved?.kind ?? "item");
  const [rows, setRows] = useState(() => savedRows(saved));
  const fields = useRef<HTMLFieldSetElement>(null);

  // React resets a form after sending it, which would leave the choice shown different from the one kept here.
  useEffect(() => {
    const form = fields.current?.form;
    const reset = (): void => {
      setKind(saved?.kind ?? "item");
      setRows(savedRows(saved));
    };
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [saved]);

  return (
    <fieldset ref={fields} className="grid min-w-0 gap-3">
      <legend className="text-sm font-medium">{t.label}</legend>
      <div className="flex flex-wrap gap-x-5">
        {KINDS.map((option) => (
          <label key={option} className="flex min-h-11 min-w-11 cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="pricing_kind"
              value={option}
              checked={kind === option}
              onChange={() => setKind(option)}
              className="size-5 shrink-0 accent-accent"
            />
            {t.kind[option]}
          </label>
        ))}
      </div>
      {kind === "range" ? (
        <RangeFields rows={rows} onChange={setRows} />
      ) : (
        <label className="field">
          {t.price[kind]}
          <input
            className="input w-full"
            type="number"
            inputMode="decimal"
            name="price"
            min="0"
            max="9999999999"
            step="0.01"
            defaultValue={saved !== null && saved.kind !== "range" ? saved.price : ""}
          />
        </label>
      )}
      {showError && (
        <p role="alert" className="text-danger">
          {t.invalid}
        </p>
      )}
    </fieldset>
  );
}
