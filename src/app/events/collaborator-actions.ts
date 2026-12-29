"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";

/** Only works for the party's owner, which the database checks. */
export async function removeCollaborator(eventId: string, userId: string): Promise<void> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("remove_collaborator", { p_event_id: eventId, p_user_id: userId });
  if (error) throw new Error(`Could not remove: ${error.message}`);
  refresh();
}

export async function leaveEvent(eventId: string): Promise<void> {
  const { supabase, userId } = await requireUser();
  const { error } = await supabase.from("event_collaborators").delete().eq("event_id", eventId).eq("user_id", userId);
  if (error) throw new Error(`Could not leave: ${error.message}`);
  redirect("/events");
}
