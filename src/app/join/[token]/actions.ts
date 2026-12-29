"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";

/** Returns true when joining failed. */
export async function joinEvent(token: string, _failed: boolean, form: FormData): Promise<boolean> {
  const { supabase } = await requireUser();
  const { data: eventId, error } = await supabase.rpc("join_event", {
    p_token: token,
    p_name: String(form.get("name") ?? "").trim(),
  });
  if (error) return true;
  redirect(`/events/${eventId}`);
}
