import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database, EventItemRow } from "./database.types";

/** What identifies an item in a plan. The same thing can come from several vendors, or from none. */
export type PlanItem = Readonly<Pick<EventItemRow, "type_id" | "name" | "vendor_id">>;

const vendorTypeSchema = z.object({
  id: z.string(),
  name: z.object({ es: z.string(), en: z.string() }),
  /** Offered for things the party owner brings, without a vendor. */
  isBasic: z.boolean(),
  /** The one for venues, which are found with Google. */
  isPlace: z.boolean(),
  /** How many vendors use it. */
  vendors: z.number(),
});
export type VendorType = Readonly<z.infer<typeof vendorTypeSchema>>;

export const vendorTypesSchema = z.object({ types: z.array(vendorTypeSchema) });

/** Approved types, the most used first. */
export async function loadVendorTypes(supabase: SupabaseClient<Database>): Promise<ReadonlyArray<VendorType>> {
  const { data, error } = await supabase.rpc("vendor_types_by_use");
  if (error) throw new Error(error.message);
  return data.map(({ id, name_es, name_en, is_basic, is_place, vendors }) => ({
    id,
    name: { es: name_es, en: name_en },
    isBasic: is_basic,
    isPlace: is_place,
    vendors,
  }));
}
