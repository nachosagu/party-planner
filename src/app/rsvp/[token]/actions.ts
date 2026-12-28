"use server";

import { redirect } from "next/navigation";
import type { RsvpStatus } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";

export async function submitRsvp(token: string, _previous: string | null, form: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_rsvp", {
    p_token: token,
    p_name: String(form.get("name") ?? "").trim(),
    p_status: String(form.get("status")) as RsvpStatus,
    p_party_size: Number(form.get("party_size") || 1),
    p_note: String(form.get("note") ?? "").trim(),
  });
  if (error) return "We couldn’t save your reply. Check the form and try again.";
  // The guest's own link, so they can come back and change their reply.
  redirect(`/rsvp/${data}?saved=1`);
}
