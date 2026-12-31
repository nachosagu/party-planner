"use client";

import type { ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import { MAX_QUANTITY, MIN_QUANTITY, readQuantity } from "@/utils/quantity";

interface ItemQuantityProps {
  /** As it was typed. */
  readonly value: string;
  readonly onChange: (value: string) => void;
}

/** How many of an item to get, with buttons to change it one by one. */
export function ItemQuantity({ value, onChange }: ItemQuantityProps): ReactElement {
  const { agreed: t, party } = useMessages();
  const quantity = readQuantity(value) ?? MIN_QUANTITY;
  return (
    <div className="flex items-end gap-2">
      <button
        type="button"
        className="btn-secondary min-w-11"
        aria-label={t.fewer}
        disabled={quantity <= MIN_QUANTITY}
        onClick={() => onChange(String(quantity - 1))}
      >
        <span aria-hidden="true">−</span>
      </button>
      <label className="field">
        {party.decide.quantity}
        <input
          className="input w-20 text-center tabular-nums"
          type="number"
          inputMode="numeric"
          name="quantity"
          min={MIN_QUANTITY}
          max={MAX_QUANTITY}
          step="1"
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <button
        type="button"
        className="btn-secondary min-w-11"
        aria-label={t.more}
        disabled={quantity >= MAX_QUANTITY}
        onClick={() => onChange(String(quantity + 1))}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}
