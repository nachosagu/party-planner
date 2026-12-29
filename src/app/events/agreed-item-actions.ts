"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { readAgreedItem, type NewAgreedItem } from "@/utils/agreed-items";

// Row-level security limits every query here to the signed-in user's own parties.

function check(error: { message: string } | null): void {
  if (error) throw new Error(`Could not save: ${error.message}`);
}

function read(form: FormData): NewAgreedItem {
  const item = readAgreedItem(form);
  if (item === null) throw new Error("Not an agreed item");
  return item;
}

export async function addAgreedItem(eventId: string, itemId: string, form: FormData): Promise<void> {
  const values = { ...read(form), event_id: eventId, item_id: itemId };
  const { supabase } = await requireUser();
  check((await supabase.from("agreed_items").insert(values)).error);
  refresh();
}

export async function editAgreedItem(id: string, form: FormData): Promise<void> {
  const values = read(form);
  const { supabase } = await requireUser();
  // Asking for the row makes it fail when someone else just removed it.
  check((await supabase.from("agreed_items").update(values).eq("id", id).select("id").single()).error);
  refresh();
}

export async function removeAgreedItem(id: string): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.from("agreed_items").delete().eq("id", id)).error);
  refresh();
}
