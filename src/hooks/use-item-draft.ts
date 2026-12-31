"use client";

import { useState } from "react";
import type { RangeRow } from "@/components/vendors/range-fields";
import type { AgreedItemRow } from "@/lib/database.types";
import { readItemPrice, type ItemPrice, type ItemPriceKind } from "@/utils/item-pricing";

/** The prices of an item as they are being typed. Those of every kind are kept, to not lose them when trying another. */
export interface ItemDraft {
  readonly kind: ItemPriceKind;
  readonly price: string;
  readonly quantity: string;
  readonly adult: string;
  readonly kid: string;
  readonly rows: ReadonlyArray<RangeRow>;
}

interface UseItemDraft {
  readonly draft: ItemDraft;
  readonly change: (changes: Partial<ItemDraft>) => void;
  /** What would be saved. Null while something is wrong. */
  readonly preview: ItemPrice | null;
}

const typed = (amount: number | null | undefined): string => (amount == null ? "" : String(amount));

function draftOf(saved: AgreedItemRow | undefined): ItemDraft {
  const pricing = saved?.pricing ?? null;
  const guest = pricing?.kind === "guest" ? pricing : null;
  return {
    kind: pricing?.kind ?? "item",
    price: typed(saved?.price),
    quantity: String(saved?.quantity ?? 1),
    adult: typed(guest?.adult),
    kid: typed(guest?.kid),
    rows:
      pricing?.kind === "range"
        ? pricing.ranges.map(({ from, to, price }, id) => ({ id, from: String(from), to: String(to), price: String(price) }))
        : [{ id: 0, from: "", to: "", price: "" }],
  };
}

/** The same fields as `ItemPricingFields`, so that both are read alike. */
function formOf({ kind, price, quantity, adult, kid, rows }: ItemDraft): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries({ price_kind: kind, price, quantity, adult_price: adult, kid_price: kid })) {
    form.set(name, value);
  }
  for (const row of rows) {
    form.append("range_from", row.from);
    form.append("range_to", row.to);
    form.append("range_price", row.price);
  }
  return form;
}

export function useItemDraft(saved: AgreedItemRow | undefined): UseItemDraft {
  const [draft, setDraft] = useState(() => draftOf(saved));
  const read = readItemPrice(formOf(draft));
  return {
    draft,
    change: (changes) => setDraft((last) => ({ ...last, ...changes })),
    preview: read === "invalid" ? null : read,
  };
}
