"use server";

import { refresh } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { GOOGLE_STATE_COOKIE, googleConsentUrl } from "@/lib/google-contacts";
import { requireUser } from "@/lib/supabase/server";

// Row-level security limits every query here to the signed-in user's own contacts,
// and database constraints validate the values.

const kindSchema = z.enum(["adult", "child"]);
const detailsSchema = z.object({
  name: z.string().trim(),
  phone: z.string().trim(),
  email: z.string().trim(),
  kind: kindSchema,
});
const newMemberSchema = z.object({ name: z.string(), kind: kindSchema });

function check(error: { message: string } | null): void {
  if (error) throw new Error(`Could not save: ${error.message}`);
}

export async function importFromGoogle(): Promise<void> {
  await requireUser();
  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;
  const redirectUri = `${origin}/contacts/google/callback`;
  const state = crypto.randomUUID();
  const url = googleConsentUrl({ state, redirectUri });
  if (!url) redirect("/contacts?error=google");
  (await cookies()).set(GOOGLE_STATE_COOKIE, `${state} ${redirectUri}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https:"),
    path: "/contacts",
    maxAge: 600,
  });
  redirect(url);
}

export async function addContact(form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.from("contacts").insert(detailsSchema.parse(Object.fromEntries(form)))).error);
  refresh();
}

/**
 * Saves a contact and invites them to the party. The caller chooses the ID, so that trying again after
 * the invitation failed doesn't save the contact twice.
 */
export async function createGuestContact(eventId: string, contactId: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const contact = { id: contactId, ...detailsSchema.parse(Object.fromEntries(form)) };
  check((await supabase.from("contacts").upsert(contact)).error);
  const invitation = { p_event_id: eventId, p_group_ids: [], p_contact_ids: [contactId] };
  check((await supabase.rpc("invite_contacts", invitation)).error);
  refresh();
}

/** Contacts from Google only send `kind`, because the next import would overwrite the rest. */
export async function updateContact(id: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const changes = z.union([detailsSchema, z.object({ kind: kindSchema })]).parse(Object.fromEntries(form));
  check((await supabase.from("contacts").update(changes).eq("id", id)).error);
  refresh();
}

export async function deleteContact(id: string): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.from("contacts").delete().eq("id", id)).error);
  refresh();
}

/** Creates a group when `id` is null. */
export async function saveGroup(id: string | null, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("save_contact_group", {
    p_id: id,
    p_name: String(form.get("name") ?? ""),
    p_contact_ids: form.getAll("contact_id").map(String),
    p_new_members: form.getAll("new_member").map((member) => newMemberSchema.parse(JSON.parse(String(member)))),
  });
  check(error);
  refresh();
}

export async function deleteGroup(id: string): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.from("contact_groups").delete().eq("id", id)).error);
  refresh();
}
