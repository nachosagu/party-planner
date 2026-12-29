import { createClient } from "@/lib/supabase/server";
import { loadVendorTypes } from "@/lib/vendor-types";

/** Approved vendor types, the most used first. */
export async function GET(): Promise<Response> {
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session) return Response.json({ error: "Sign in first" }, { status: 401 });
  try {
    return Response.json({ types: await loadVendorTypes(supabase) });
  } catch (error) {
    console.error("Loading vendor types failed:", error);
    return Response.json({ error: "Loading vendor types failed" }, { status: 500 });
  }
}
