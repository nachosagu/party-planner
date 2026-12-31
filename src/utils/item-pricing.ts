import { z } from "zod";
import { findRange, readRanges, typedPrice, type RangePricing } from "./price-ranges";
import { adultsOf, type PartyGuests } from "./guest-count";
import { sumMoney } from "./payments";
import { readQuantity } from "./quantity";

interface GuestPricing {
  readonly kind: "guest";
  readonly adult: number;
  /** Null when kids pay the same as adults. */
  readonly kid: number | null;
}

/** A price that depends on how many people come. */
export type ItemPricing = GuestPricing | RangePricing;
export type ItemPriceKind = "item" | ItemPricing["kind"];

export interface ItemPrice {
  /** What each one costs. Null until it is known, or when it depends on the guests. */
  readonly price: number | null;
  /** Only counts for a price per item. */
  readonly quantity: number;
  readonly pricing: ItemPricing | null;
}

export type UnpricedReason = "no_price" | "no_guests" | "out_of_range";

/** What an item costs in total, or why it isn't known. */
export function itemCostFor({ price, quantity, pricing }: ItemPrice, guests: PartyGuests): number | UnpricedReason {
  if (pricing === null) return price === null ? "no_price" : sumMoney([price * quantity]);
  const [people, adults] = [guests.expected_guests, adultsOf(guests)];
  if (people === null || adults === null) return "no_guests";
  if (pricing.kind === "range") return findRange(pricing, people)?.price ?? "out_of_range";
  return sumMoney([pricing.adult * adults, (pricing.kid ?? pricing.adult) * guests.expected_kids]);
}

const UNKNOWN: ItemPrice = { price: null, quantity: 1, pricing: null };
const optionalPrice = z.union([z.string().trim().length(0).transform(() => null), typedPrice]);

/** Reads `ItemPricingFields`. Blank prices are not known yet. */
export function readItemPrice(form: FormData): ItemPrice | "invalid" {
  const kind = form.get("price_kind");
  if (kind === "item") {
    const price = optionalPrice.safeParse(form.get("price"));
    const quantity = readQuantity(String(form.get("quantity") ?? ""));
    return price.success && quantity !== null ? { price: price.data, quantity, pricing: null } : "invalid";
  }
  if (kind === "guest") {
    const adult = optionalPrice.safeParse(form.get("adult_price"));
    const kid = optionalPrice.safeParse(form.get("kid_price"));
    if (!adult.success || !kid.success) return "invalid";
    if (adult.data === null) return kid.data === null ? UNKNOWN : "invalid";
    return { ...UNKNOWN, pricing: { kind, adult: adult.data, kid: kid.data } };
  }
  if (kind !== "range") return "invalid";
  const pricing = readRanges(form);
  return pricing === "invalid" ? pricing : { ...UNKNOWN, pricing };
}
