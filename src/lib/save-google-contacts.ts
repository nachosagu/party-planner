import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import type { GoogleContact } from "./google-contacts";

/** Adds new contacts and updates the ones imported before. Whether someone is a kid is only known here, so it stays. */
export async function saveGoogleContacts(
  supabase: SupabaseClient<Database>,
  contacts: ReadonlyArray<GoogleContact>,
): Promise<void> {
  // One statement can't update the same row twice.
  const unique = [...new Map(contacts.map((contact) => [contact.google_id, contact])).values()];
  if (unique.length === 0) return;
  const { error } = await supabase.from("contacts").upsert(unique, { onConflict: "owner_id,google_id" });
  if (error) throw new Error(`Could not save contacts: ${error.message}`);
}
