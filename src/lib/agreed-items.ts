import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgreedItemRow, Database } from "./database.types";

/** What was agreed with the vendors of a party, oldest first. */
export async function loadAgreedItems(
  supabase: SupabaseClient<Database>,
  eventId: string,
): Promise<ReadonlyArray<AgreedItemRow>> {
  const { data, error } = await supabase.from("agreed_items").select("*").eq("event_id", eventId).order("created_at");
  if (error) throw new Error(error.message);
  // TODO: return the data as it is once the hosted database has 20261229230000_item_quantity.sql and
  // 20261231000000_guest_prices.sql.
  return data.map((item) => ({ ...item, quantity: item.quantity ?? 1, pricing: item.pricing ?? null }));
}
