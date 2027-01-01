"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { ContactKind, Database, EventItemRow, PartyStep, RsvpStatus, TaskKind, VendorStatus } from "@/lib/database.types";
import { deleteAttachments } from "@/lib/payment-files";
import { requireUser } from "@/lib/supabase/server";
import { readGuestCount } from "@/utils/guest-count";

// Row-level security limits every query here to the signed-in user's own parties,
// and database constraints validate the values.

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const amount = (form: FormData, key: string) => Number(text(form, key) || 0);
const optionalAmount = (form: FormData, key: string) => (text(form, key) === "" ? null : amount(form, key));

function check(error: { message: string } | null) {
  if (error) throw new Error(`Could not save: ${error.message}`);
}

/** Saves `PlaceInput`. A venue just chosen there also becomes a vendor and an idea, in place of the last one. */
async function savePlace(supabase: SupabaseClient<Database>, eventId: string, form: FormData): Promise<void> {
  const { error } = await supabase.rpc("set_event_place", {
    p_event_id: eventId,
    p_location: text(form, "location"),
    p_place_id: text(form, "location_place_id"),
    p_name: text(form, "venue_name"),
    p_address: text(form, "venue_address"),
    p_city: text(form, "venue_city"),
  });
  check(error);
}

function eventValues(form: FormData) {
  return {
    title: text(form, "title"),
    description: text(form, "description"),
    starts_at: text(form, "starts_at"),
    currency: text(form, "currency"),
    budget: amount(form, "budget"),
  };
}

export async function createEvent(form: FormData) {
  const { supabase } = await requireUser();
  const event = { title: text(form, "title"), starts_at: text(form, "starts_at") };
  const { data, error } = await supabase.from("events").insert(event).select("id").single();
  check(error);
  redirect(`/events/${data!.id}`);
}

export async function updateEvent(id: string, form: FormData) {
  const { supabase } = await requireUser();
  await savePlace(supabase, id, form);
  check((await supabase.from("events").update(eventValues(form)).eq("id", id)).error);
  refresh();
}

export async function setEventStep(id: string, step: PartyStep): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.from("events").update({ step }).eq("id", id)).error);
  refresh();
}

export async function setEventBudget(id: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const values = { budget: amount(form, "budget"), currency: text(form, "currency") };
  check((await supabase.from("events").update(values).eq("id", id)).error);
  refresh();
}

export async function setExpectedGuests(id: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const guests = readGuestCount(form);
  if (guests === null) throw new Error("Not a number of people");
  check((await supabase.from("events").update(guests).eq("id", id)).error);
  refresh();
}

export async function setEventPlace(id: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  await savePlace(supabase, id, form);
  refresh();
}

/** Leaves the party without a place, so its idea goes too. With payments, the idea stays as cancelled. */
export async function removePlace(id: string): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.rpc("remove_event_place", { p_event_id: id })).error);
  refresh();
}

export async function deleteEvent(id: string) {
  const { supabase, userId } = await requireUser();
  // Checked first, because collaborators can delete files but not the party.
  const { data, error } = await supabase.from("events").select("owner_id").eq("id", id).single();
  check(error);
  if (data?.owner_id !== userId) throw new Error("Only the owner can delete the party");
  await deleteAttachments(supabase, "event_id", id);
  check((await supabase.from("events").delete().eq("id", id)).error);
  redirect("/events");
}

/**
 * Adds something the owner brings, with a type, or something a vendor offers. The latter gets its type from the
 * offer, and also brings its price, and the vendor's name and contact, ready for the planning step.
 */
export async function addEventItem(
  eventId: string,
  typeId: string | null,
  name: string,
  vendorId: string | null,
): Promise<void> {
  const { supabase } = await requireUser();
  let source: Partial<EventItemRow> = { type_id: typeId };
  if (vendorId !== null) {
    const [vendor, offer] = await Promise.all([
      supabase.from("vendors").select("name, phone, email, currency").eq("id", vendorId).single(),
      supabase.from("vendor_offers").select("type_id, pricing").eq("vendor_id", vendorId).eq("name", name).single(),
    ]);
    check(vendor.error ?? offer.error);
    const pricing = offer.data?.pricing ?? null;
    source = {
      type_id: offer.data?.type_id ?? null,
      pricing,
      pricing_currency: pricing && (vendor.data?.currency ?? null),
      vendor_id: vendorId,
      vendor_name: vendor.data?.name ?? "",
      vendor_contact: vendor.data?.phone || vendor.data?.email || "",
    };
  }
  const { error } = await supabase
    .from("event_items")
    .upsert(
      { ...source, event_id: eventId, name },
      { onConflict: "event_id,type_id,proposal_id,name,vendor_id", ignoreDuplicates: true },
    );
  check(error);
  refresh();
}

/** `repeated` means that the category already has that idea. */
export type AddFromCategoryResult = "added" | "repeated";

/** Adds something without a vendor, under an approved type or one that a moderator will review. */
export async function addFromCategory(eventId: string, form: FormData): Promise<AddFromCategoryResult> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("add_item_from_category", {
    p_event_id: eventId,
    p_name: text(form, "name"),
    p_contact: "",
    p_type_id: text(form, "type_id") || null,
    p_proposed_type: text(form, "proposed_type") || null,
  });
  check(error);
  if (!data) return "repeated";
  refresh();
  return "added";
}

export async function setItemPrice(id: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.from("event_items").update({ price: optionalAmount(form, "price") }).eq("id", id)).error);
  refresh();
}

export async function setItemQuantity(id: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.from("event_items").update({ quantity: amount(form, "quantity") }).eq("id", id)).error);
  refresh();
}

/** Taking an idea out also loses what was paid for it. Bringing it back leaves its payments as they are. */
export async function setItemKept(id: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const { error } = form.has("kept")
    ? await supabase.from("event_items").update({ kept: true }).eq("id", id)
    : await supabase.rpc("cancel_item", { p_item_id: id });
  check(error);
  refresh();
}

export async function setItemVendor(id: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const vendor = { vendor_name: text(form, "vendor_name"), vendor_contact: text(form, "vendor_contact") };
  check((await supabase.from("event_items").update(vendor).eq("id", id)).error);
  refresh();
}

export async function setVendorStatus(id: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const vendor_status = text(form, "status") as VendorStatus;
  check((await supabase.from("event_items").update({ vendor_status }).eq("id", id)).error);
  refresh();
}

export async function inviteContacts(eventId: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("invite_contacts", {
    p_event_id: eventId,
    p_group_ids: form.getAll("group_id").map(String),
    p_contact_ids: form.getAll("contact_id").map(String),
  });
  check(error);
  refresh();
}

/** Saves guests as a group of contacts. Each one keeps their own invitation. */
export async function groupGuests(eventId: string, guestIds: string[], name: string): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.rpc("group_guests", { p_event_id: eventId, p_name: name, p_guest_ids: guestIds })).error);
  refresh();
}

export interface GuestGroupChanges {
  readonly name: string;
  readonly contactIds: ReadonlyArray<string>;
  readonly newMembers: ReadonlyArray<{ readonly name: string; readonly kind: ContactKind }>;
}

/** Edits a group, and who it brings to this party. */
export async function saveGuestGroup(eventId: string, groupId: string, changes: GuestGroupChanges): Promise<void> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("save_guest_group", {
    p_event_id: eventId,
    p_group_id: groupId,
    p_name: changes.name,
    p_contact_ids: [...changes.contactIds],
    p_new_members: [...changes.newMembers],
  });
  check(error);
  refresh();
}

export async function setGuestStatus(id: string, form: FormData) {
  const { supabase } = await requireUser();
  const status = text(form, "status") as RsvpStatus;
  check((await supabase.from("guests").update({ status }).eq("id", id)).error);
  refresh();
}

export async function addTask(eventId: string, kind: TaskKind, form: FormData) {
  const { supabase } = await requireUser();
  const task = { event_id: eventId, kind, title: text(form, "title"), assignee: text(form, "assignee") };
  check((await supabase.from("tasks").insert(task)).error);
  refresh();
}

export async function setTaskDone(id: string, form: FormData) {
  const { supabase } = await requireUser();
  check((await supabase.from("tasks").update({ done: form.has("done") }).eq("id", id)).error);
  refresh();
}

export async function addExpense(eventId: string, form: FormData) {
  const { supabase } = await requireUser();
  const expense = { event_id: eventId, label: text(form, "label"), planned: amount(form, "planned") };
  check((await supabase.from("expenses").insert(expense)).error);
  refresh();
}

export async function setExpenseActual(id: string, form: FormData) {
  const { supabase } = await requireUser();
  const actual = optionalAmount(form, "actual");
  check((await supabase.from("expenses").update({ actual }).eq("id", id)).error);
  refresh();
}

export type RemovableTable = "guests" | "tasks" | "expenses" | "event_items";

export async function removeItem(table: RemovableTable, id: string) {
  // Arguments come from the browser, so the table name must be checked at run time.
  if (!["guests", "tasks", "expenses", "event_items"].includes(table)) throw new Error("Unknown list");
  const { supabase } = await requireUser();
  check((await supabase.from(table).delete().eq("id", id)).error);
  refresh();
}
