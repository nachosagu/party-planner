import { z } from "zod";
import { pricingSchema } from "@/utils/pricing";

/** Something a real vendor offers, as the search returns it. */
const vendorIdeaSchema = z.object({
  offerId: z.string(),
  vendorId: z.string(),
  vendorName: z.string(),
  /** Null until its type is approved. */
  typeId: z.string().nullable(),
  name: z.string(),
  city: z.string(),
  currency: z.string(),
  priceFrom: z.number().nullable(),
  pricing: pricingSchema.nullable(),
  source: z.enum(["store", "community"]),
  promotedUntil: z.string().nullable(),
  recommendations: z.number(),
});
export type VendorIdea = Readonly<z.infer<typeof vendorIdeaSchema>>;

export const vendorSearchSchema = z.object({ ideas: z.array(vendorIdeaSchema) });
