import { z } from "zod";
import { agreedPrice, missingPrices } from "./agreed-items";
import type { PartyGuests } from "./guest-count";
import type { ItemPrice } from "./item-pricing";
import { findRange, priceSchema, rangePricingSchema, readRanges, typedPrice } from "./price-ranges";

export const pricingSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("item"), price: priceSchema }).readonly(),
  z.object({ kind: z.literal("person"), price: priceSchema }).readonly(),
  rangePricingSchema,
]);

export type Pricing = z.infer<typeof pricingSchema>;
export type PricingKind = Pricing["kind"];

export interface PricedItem {
  /** Its items. Once all have a price, their total wins over the other prices. */
  readonly agreed?: ReadonlyArray<ItemPrice>;
  /** Typed by the planners. It wins over the calculated one. */
  readonly price: number | null;
  readonly pricing: Pricing | null;
  readonly pricing_currency: string | null;
  /** Only counts for a price per item. */
  readonly quantity: number;
}

export interface PartySize {
  readonly currency: string;
  readonly expected_guests: number | null;
}

export type ItemCost =
  | { readonly status: "known"; readonly amount: number }
  | { readonly status: "unknown"; readonly reason: "no_price" | "no_guests" | "out_of_range" | "currency" };

const known = (amount: number): ItemCost => ({ status: "known", amount: Math.round(amount * 100) / 100 });
const unknown = (reason: Extract<ItemCost, { status: "unknown" }>["reason"]): ItemCost => ({ status: "unknown", reason });

/** What an idea costs a party in total. While some of its items have no price, it is at least what the others cost. */
export function itemCost(item: PricedItem, party: PartySize & PartyGuests): ItemCost {
  const { agreed = [] } = item;
  const total = agreedPrice(agreed, party);
  const estimate = estimatedCost(item, party);
  if (total === null) return estimate;
  if (missingPrices(agreed, party) === 0 || estimate.status === "unknown") return known(total);
  return known(Math.max(total, estimate.amount));
}

/** What an idea costs without counting its items. */
export function estimatedCost({ price, pricing, pricing_currency, quantity }: Omit<PricedItem, "agreed">, party: PartySize): ItemCost {
  if (price !== null) return known(price);
  if (pricing === null) return unknown("no_price");
  if (pricing_currency !== party.currency) return unknown("currency");
  if (pricing.kind === "item") return known(pricing.price * quantity);

  const people = party.expected_guests;
  if (people === null) return unknown("no_guests");
  if (pricing.kind === "person") return known(pricing.price * people);
  const range = findRange(pricing, people);
  return range ? known(range.price) : unknown("out_of_range");
}

/** Reads `PricingFields`. Null when no price was given. */
export function readPricing(form: FormData): Pricing | null | "invalid" {
  const kind = form.get("pricing_kind");
  if (kind === "range") return readRanges(form);
  if (kind !== "item" && kind !== "person") return "invalid";

  const text = String(form.get("price") ?? "").trim();
  if (text === "") return null;
  const price = typedPrice.safeParse(text);
  return price.success ? { kind, price: price.data } : "invalid";
}
