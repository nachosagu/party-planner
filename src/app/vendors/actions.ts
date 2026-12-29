"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { VendorField } from "@/lib/database.types";
import { requireUser } from "@/lib/supabase/server";
import { readPricing, type Pricing } from "@/utils/pricing";
import { cleanDetail } from "@/utils/vendor-details";

// Row-level security and database constraints check who can add what.

const offerSchema = z.object({
  offer: z.string().trim(),
  /** One of these two has a value. */
  type_id: z.string(),
  proposed_type: z.string().trim(),
});
const vendorSchema = offerSchema.extend({
  name: z.string().trim(),
  city: z.string().trim(),
  phone: z.string().trim(),
  email: z.string().trim(),
  currency: z.string(),
  is_store: z.string().optional(),
});

function pricingOf(form: FormData): Pricing | null {
  const pricing = readPricing(form);
  // The form already explains this before sending.
  if (pricing === "invalid") throw new Error("Could not save: invalid price");
  return pricing;
}

const offerValues = (offer: z.infer<typeof offerSchema>, form: FormData) => ({
  p_offer: offer.offer,
  p_pricing: pricingOf(form),
  p_type_id: offer.type_id || null,
  p_proposed_type: offer.proposed_type || null,
});

export async function createVendor(form: FormData): Promise<string> {
  const { supabase } = await requireUser();
  const vendor = vendorSchema.parse(Object.fromEntries(form));
  const { data, error } = await supabase.rpc("create_vendor", {
    p_source: vendor.is_store === undefined ? "community" : "store",
    p_name: vendor.name,
    p_city: vendor.city,
    p_phone: vendor.phone,
    p_email: vendor.email,
    p_currency: vendor.currency,
    ...offerValues(vendor, form),
  });
  if (error) throw new Error(`Could not save: ${error.message}`);
  return data;
}

export type AddOfferResult = "added" | "repeated";

export async function addVendorOffer(vendorId: string, form: FormData): Promise<AddOfferResult> {
  const { supabase } = await requireUser();
  const offer = offerSchema.parse(Object.fromEntries(form));
  const { error } = await supabase.rpc("add_vendor_offer", { p_vendor_id: vendorId, ...offerValues(offer, form) });
  if (error?.code === "23505") return "repeated";
  if (error) throw new Error(`Could not save: ${error.message}`);
  refresh();
  return "added";
}

export async function setOfferPricing(offerId: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("set_offer_pricing", { p_offer_id: offerId, p_pricing: pricingOf(form) });
  if (error) throw new Error(`Could not save: ${error.message}`);
  refresh();
}

/** `pending` means that a moderator has to accept the change first. */
export type SaveDetailResult = "applied" | "pending" | "invalid";

export async function saveVendorDetail(vendorId: string, field: VendorField, text: string): Promise<SaveDetailResult> {
  const { supabase } = await requireUser();
  const value = cleanDetail(field, text);
  if (value === null) return "invalid";
  const { data, error } = await supabase.rpc("save_vendor_detail", {
    p_vendor_id: vendorId,
    p_field: field,
    p_value: value,
  });
  if (error?.code === "23514") return "invalid";
  if (error) throw new Error(`Could not save: ${error.message}`);
  refresh();
  return data === "pending" ? "pending" : "applied";
}

/** The path of the user's own link to recommend this vendor. */
export async function recommendVendor(vendorId: string): Promise<string> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("recommend_vendor", { p_vendor_id: vendorId });
  if (error) throw new Error(`Could not recommend: ${error.message}`);
  return `/recommend/${data}`;
}
