import { z } from "zod";

// The same limits as the database.
export const MAX_PEOPLE = 100_000;
const MAX_RANGES = 20;

export const priceSchema = z.number().min(0);
const rangeSchema = z.object({ from: z.number(), to: z.number(), price: priceSchema }).readonly();
export const rangePricingSchema = z.object({ kind: z.literal("range"), ranges: z.array(rangeSchema).readonly() }).readonly();

/** What a group of this size pays in total. Both ends are included. */
export type PriceRange = z.infer<typeof rangeSchema>;
export type RangePricing = z.infer<typeof rangePricingSchema>;

export const findRange = ({ ranges }: RangePricing, people: number): PriceRange | undefined =>
  ranges.find(({ from, to }) => from <= people && people <= to);

export const typedPrice = z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/).transform(Number);
const typedPeople = z.string().trim().regex(/^\d+$/).transform(Number).pipe(z.number().min(1).max(MAX_PEOPLE));
const typedRanges = z
  .array(z.object({ from: typedPeople, to: typedPeople, price: typedPrice }))
  .min(1)
  .max(MAX_RANGES);

/** Reads `RangeFields`. */
export function readRanges(form: FormData): RangePricing | "invalid" {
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
