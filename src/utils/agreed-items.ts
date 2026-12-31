import { z } from "zod";
import type { AgreedItemRow } from "@/lib/database.types";
import type { PartyGuests } from "./guest-count";
import { itemCostFor, readItemPrice, type ItemPrice, type UnpricedReason } from "./item-pricing";
import { sumMoney, typedAmount } from "./payments";

export const MAX_DESCRIPTION_LENGTH = 200;

/** What an item costs for this party. Null while it isn't known. */
export function itemTotal(item: ItemPrice, guests: PartyGuests): number | null {
  const cost = itemCostFor(item, guests);
  return typeof cost === "number" ? cost : null;
}

/** What is missing to know what an item costs. Null when it is known. */
export function unpricedReason(item: ItemPrice, guests: PartyGuests): UnpricedReason | null {
  const cost = itemCostFor(item, guests);
  return typeof cost === "number" ? null : cost;
}

/** What the items with a price add up to. Null when none has one, which is different from free. */
export function agreedPrice(items: ReadonlyArray<ItemPrice>, guests: PartyGuests): number | null {
  const totals = items.map((item) => itemTotal(item, guests)).filter((total) => total !== null);
  return totals.length === 0 ? null : sumMoney(totals);
}

/** How many items still wait for a price, or for the guests it depends on. */
export const missingPrices = (items: ReadonlyArray<ItemPrice>, guests: PartyGuests): number =>
  items.filter((item) => itemTotal(item, guests) === null).length;

/** The security deposits the vendor asks for. They come back, so they are not part of the price. */
export const agreedDeposit = (items: ReadonlyArray<Pick<AgreedItemRow, "deposit">>): number =>
  sumMoney(items.map(({ deposit }) => deposit));

const detailsSchema = z.object({
  description: z.string().trim().min(1).max(MAX_DESCRIPTION_LENGTH),
  deposit: z.union([z.literal(null).transform(() => 0), typedAmount.pipe(z.number().positive())]),
});

export type NewAgreedItem = z.infer<typeof detailsSchema> & ItemPrice;

/** Reads `AgreedItemForm`. Null when something is missing or wrong. */
export function readAgreedItem(form: FormData): NewAgreedItem | null {
  const details = detailsSchema.safeParse({
    description: form.get("description"),
    deposit: form.has("has_deposit") ? (form.get("deposit") ?? "") : null,
  });
  const price = readItemPrice(form);
  return details.success && price !== "invalid" ? { ...details.data, ...price } : null;
}
