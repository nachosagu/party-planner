"use client";

import type { ReactElement } from "react";
import { useMessages } from "@/i18n/client";

/** A group size as it is being typed. */
export interface RangeRow {
  readonly id: number;
  readonly from: string;
  readonly to: string;
  readonly price: string;
}

interface RangeFieldsProps {
  readonly rows: ReadonlyArray<RangeRow>;
  readonly onChange: (rows: ReadonlyArray<RangeRow>) => void;
}

const MAX_ROWS = 20;

export function RangeFields({ rows, onChange }: RangeFieldsProps): ReactElement {
  const { pricing: t } = useMessages().vendors;

  function add(): void {
    const last = Number(rows.at(-1)?.to);
    const id = Math.max(0, ...rows.map((row) => row.id)) + 1;
    onChange([...rows, { id, from: last > 0 ? String(last + 1) : "", to: "", price: "" }]);
  }

  const set = (id: number, change: Partial<RangeRow>): void =>
    onChange(rows.map((row) => (row.id === id ? { ...row, ...change } : row)));

  const people = { className: "input w-full", type: "number", inputMode: "numeric", min: 1, max: 100000, required: true } as const;
  return (
    <div className="grid gap-4">
      {rows.map(({ id, from, to, price }, i) => (
        <div key={id} role="group" aria-label={t.size(i + 1)} className="grid grid-cols-2 gap-3 border-l-2 border-line pl-3">
          <label className="field min-w-0">
            {t.sizeFrom}
            <input {...people} name="range_from" value={from} onChange={(e) => set(id, { from: e.target.value })} />
          </label>
          <label className="field min-w-0">
            {t.sizeTo}
            <input {...people} name="range_to" value={to} onChange={(e) => set(id, { to: e.target.value })} />
          </label>
          <label className="field col-span-2 min-w-0">
            {t.sizePrice}
            <input
              className="input w-full"
              type="number"
              inputMode="decimal"
              min="0"
              max="9999999999"
              step="0.01"
              required
              name="range_price"
              value={price}
              onChange={(e) => set(id, { price: e.target.value })}
            />
          </label>
          {rows.length > 1 && (
            <button
              type="button"
              className="btn-link justify-self-start"
              aria-label={t.removeSize(i + 1)}
              onClick={() => onChange(rows.filter((row) => row.id !== id))}
            >
              {t.remove}
            </button>
          )}
        </div>
      ))}
      {rows.length < MAX_ROWS && (
        <button type="button" className="btn-secondary justify-self-start" onClick={add}>
          {t.addSize}
        </button>
      )}
    </div>
  );
}
