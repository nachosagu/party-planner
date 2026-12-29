"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { ItemCategory, PartyStep, RsvpStatus, TaskKind, VendorStatus } from "@/lib/database.types";
import { requireUser } from "@/lib/supabase/server";

// Row-level security limits every query here to the signed-in user's own parties,
// and database constraints validate the values.

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const amount = (form: FormData, key: string) => Number(text(form, key) || 0);
const optionalAmount = (form: FormData, key: string) => (text(form, key) === "" ? null : amount(form, key));

function check(error: { message: string } | null) {
  if (error) throw new Error(`Could not save: ${error.message}`);
}

function eventValues(form: FormData) {
  return {
    title: text(form, "title"),
    description: text(form, "description"),
    location: text(form, "location"),
    location_place_id: text(form, "location_place_id"),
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

export async function setPlacePrice(id: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.from("events").update({ place_price: optionalAmount(form, "price") }).eq("id", id)).error);
  refresh();
}

export async function setEventPlace(id: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const place = { location: text(form, "location"), location_place_id: text(form, "location_place_id") };
  check((await supabase.from("events").update(place).eq("id", id)).error);
  refresh();
}

export async function deleteEvent(id: string) {
  const { supabase } = await requireUser();
  check((await supabase.from("events").delete().eq("id", id)).error);
  redirect("/events");
}

export async function addEventItem(eventId: string, category: ItemCategory, name: string): Promise<void> {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("event_items")
    .upsert({ event_id: eventId, category, name }, { onConflict: "event_id,category,name", ignoreDuplicates: true });
  check(error);
  refresh();
}

export async function setItemPrice(id: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.from("event_items").update({ price: optionalAmount(form, "price") }).eq("id", id)).error);
  refresh();
}

export async function setItemKept(id: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.from("event_items").update({ kept: form.has("kept") }).eq("id", id)).error);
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

export async function addGuest(eventId: string, form: FormData) {
  const { supabase } = await requireUser();
  check((await supabase.from("guests").insert({ event_id: eventId, name: text(form, "name") })).error);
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
