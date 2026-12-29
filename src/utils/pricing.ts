import { z } from "zod";
import { agreedPrice, missingPrices } from "./agreed-items";

// The same limits as the database.
const MAX_PEOPLE = 100_000;
const MAX_RANGES = 20;

const priceSchema = z.number().min(0);
const rangeSchema = z.object({ from: z.number(), to: z.number(), price: priceSchema }).readonly();
export const pricingSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("item"), price: priceSchema }).readonly(),
  z.object({ kind: z.literal("person"), price: priceSchema }).readonly(),
  z.object({ kind: z.literal("range"), ranges: z.array(rangeSchema).readonly() }).readonly(),
]);

/** What a group of this size pays in total. Both ends are included. */
export type PriceRange = z.infer<typeof rangeSchema>;
export type Pricing = z.infer<typeof pricingSchema>;
export type PricingKind = Pricing["kind"];

export interface PricedItem {
  /** Its items. Once all have a price, their total wins over the other prices. */
  readonly agreed?: ReadonlyArray<{ readonly price: number | null }>;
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
export function itemCost(item: PricedItem, party: PartySize): ItemCost {
  const { agreed = [] } = item;
  const total = agreedPrice(agreed);
  const estimate = estimatedCost(item, party);
  if (total === null) return estimate;
  if (missingPrices(agreed) === 0 || estimate.status === "unknown") return known(total);
  return known(Math.max(total, estimate.amount));
}

function estimatedCost({ price, pricing, pricing_currency, quantity }: PricedItem, party: PartySize): ItemCost {
  if (price !== null) return known(price);
  if (pricing === null) return unknown("no_price");
  if (pricing_currency !== party.currency) return unknown("currency");
  if (pricing.kind === "item") return known(pricing.price * quantity);

  const people = party.expected_guests;
  if (people === null) return unknown("no_guests");
  if (pricing.kind === "person") return known(pricing.price * people);
  const range = pricing.ranges.find(({ from, to }) => from <= people && people <= to);
  return range ? known(range.price) : unknown("out_of_range");
}

const typedPrice = z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/).transform(Number);
const typedPeople = z.string().trim().regex(/^\d+$/).transform(Number).pipe(z.number().min(1).max(MAX_PEOPLE));
const typedRanges = z
  .array(z.object({ from: typedPeople, to: typedPeople, price: typedPrice }))
  .min(1)
  .max(MAX_RANGES);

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

function readRanges(form: FormData): Pricing | "invalid" {
  const [to, prices] = [form.getAll("range_to"), form.getAll("range_price")];
  const typed = typedRanges.safeParse(
    form.getAll("range_from").map((from, i) => ({ from, to: to[i], price: prices[i] })),
  );
  if (!typed.success) return "invalid";

  const ranges: PriceRange[] = [];
  for (const range of typed.data.toSorted((a, b) => a.from - b.from)) {
    const last = ranges.at(-1)?.to ?? 0;
    // People say "25 to 50" and "50 to 100", so a shared limit belongs to the smaller group.
    const from = range.from === last ? last + 1 : range.from;
    if (from <= last || range.to < from) return "invalid";
    ranges.push({ ...range, from });
  }
  return { kind: "range", ranges };
}
