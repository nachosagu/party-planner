import { isUuid } from "@/lib/format";
import { fileUrl } from "@/lib/payment-files";
import { createClient } from "@/lib/supabase/server";

/** Opens a payment's file. The planners of its party are the only ones who find it. */
export async function GET(_request: Request, { params }: RouteContext<"/api/attachments/[id]">): Promise<Response> {
  const [{ id }, supabase] = await Promise.all([params, createClient()]);
  const { data: session } = await supabase.auth.getClaims();
  if (!session) return Response.json({ error: "Sign in first" }, { status: 401 });
  if (!isUuid(id)) return Response.json({ error: "Not found" }, { status: 404 });

  const { data, error } = await supabase
    .from("payment_attachments")
    .select("id, event_id, payment_id")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("Attachment lookup failed:", error);
    return Response.json({ error: "Could not open the file" }, { status: 500 });
  }
  if (!data) return Response.json({ error: "Not found" }, { status: 404 });
  // The address only works for a minute, so nothing may keep it.
  return new Response(null, {
    status: 307,
    headers: { Location: await fileUrl(supabase, data), "Cache-Control": "no-store" },
  });
}
