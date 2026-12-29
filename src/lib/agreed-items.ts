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
  return data;
}
