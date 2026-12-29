import type { NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { VendorIdea } from "@/lib/vendors";
import { placePromoted } from "@/utils/place-promoted";

const paramsSchema = z.object({
  q: z.string().trim().max(100).default(""),
  type: z.uuid().optional(),
});

/** What vendors offer: ?q=<words>&type=<type ID>. Promoted vendors are already in their place. */
export async function GET(request: NextRequest): Promise<Response> {
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session) return Response.json({ error: "Sign in first" }, { status: 401 });

  const params = paramsSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!params.success) return Response.json({ error: "Bad request" }, { status: 400 });

  const { q, type } = params.data;
  const { data, error } = await supabase.rpc("search_vendor_offers", { p_query: q, p_type_id: type ?? null });
  if (error) {
    console.error("Vendor search failed:", error);
    return Response.json({ error: "Vendor search failed" }, { status: 500 });
  }
  const ideas = data.map(
    (row): VendorIdea => ({
      offerId: row.offer_id,
      vendorId: row.vendor_id,
      vendorName: row.vendor_name,
      typeId: row.type_id,
      name: row.name,
      city: row.city,
      currency: row.currency,
      priceFrom: row.price_from,
      pricing: row.pricing,
      source: row.source,
      promotedUntil: row.promoted_until,
      recommendations: row.recommendations,
    }),
  );
  return Response.json({ ideas: placePromoted(ideas, new Date()) });
}
