import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, ItemProposal } from "./database.types";

/** Categories waiting for a moderator in any party the user plans, by name. */
export async function loadItemProposals(supabase: SupabaseClient<Database>): Promise<ReadonlyArray<ItemProposal>> {
  const { data, error } = await supabase.rpc("my_item_proposals");
  if (error) throw new Error(error.message);
  return data;
}
