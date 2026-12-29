import { z } from "zod";
import type { AgreedItemRow } from "@/lib/database.types";
import { sumMoney, typedAmount } from "./payments";

export const MAX_DESCRIPTION_LENGTH = 200;

type Priced = Pick<AgreedItemRow, "price">;

/** What the items with a price add up to. Null when none has one, which is different from free. */
export function agreedPrice(items: ReadonlyArray<Priced>): number | null {
  const prices = items.flatMap(({ price }) => (price === null ? [] : [price]));
  return prices.length === 0 ? null : sumMoney(prices);
}

/** How many items still wait for a price. */
export const missingPrices = (items: ReadonlyArray<Priced>): number => items.filter(({ price }) => price === null).length;

/** The security deposits the vendor asks for. They come back, so they are not part of the price. */
export const agreedDeposit = (items: ReadonlyArray<Pick<AgreedItemRow, "deposit">>): number =>
  sumMoney(items.map(({ deposit }) => deposit));

const agreedItemSchema = z.object({
  description: z.string().trim().min(1).max(MAX_DESCRIPTION_LENGTH),
  price: z.union([z.string().trim().length(0).transform(() => null), typedAmount]),
  deposit: z.union([z.literal(null).transform(() => 0), typedAmount.pipe(z.number().positive())]),
});

export type NewAgreedItem = z.infer<typeof agreedItemSchema>;

/** Reads `AgreedItemForm`. Null when something is missing or wrong. */
export function readAgreedItem(form: FormData): NewAgreedItem | null {
  const typed = agreedItemSchema.safeParse({
    description: form.get("description"),
    price: form.get("price"),
    deposit: form.has("has_deposit") ? (form.get("deposit") ?? "") : null,
  });
  return typed.success ? typed.data : null;
}
