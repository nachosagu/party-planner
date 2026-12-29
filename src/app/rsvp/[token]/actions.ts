"use server";

import { redirect } from "next/navigation";
import type { RsvpStatus } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";

/** Returns true when the reply could not be saved. */
export async function submitRsvp(token: string, _failed: boolean, form: FormData): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_rsvp", {
    p_token: token,
    p_name: String(form.get("name") ?? "").trim(),
    p_status: String(form.get("status")) as RsvpStatus,
    p_party_size: Number(form.get("party_size") || 1),
    p_note: String(form.get("note") ?? "").trim(),
  });
  if (error) return true;
  // The guest's own link, so they can come back and change their reply.
  redirect(`/rsvp/${data}?saved=1`);
}
