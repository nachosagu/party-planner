"use server";

import { refresh } from "next/cache";
import type { PaymentStatus } from "@/lib/database.types";
import { isUuid } from "@/lib/format";
import { deleteAttachments, uploadUrl } from "@/lib/payment-files";
import { requireUser } from "@/lib/supabase/server";
import { fileProblem, readPayment } from "@/utils/payments";

// Row-level security limits every query here to the signed-in user's own parties,
// and database constraints validate the values.

function check(error: { message: string } | null): void {
  if (error) throw new Error(`Could not save: ${error.message}`);
}

/** Returns the ID of the new payment. */
export async function addPayment(eventId: string, itemId: string, form: FormData): Promise<string> {
  const read = readPayment(form);
  if (!read.ok) throw new Error(`Not a payment: ${read.error}`);
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("payments")
    .insert({ ...read.payment, event_id: eventId, item_id: itemId })
    .select("id")
    .single();
  if (error) throw new Error(`Could not save: ${error.message}`);
  refresh();
  return data.id;
}

export async function editPayment(id: string, form: FormData): Promise<void> {
  const read = readPayment(form);
  if (!read.ok) throw new Error(`Not a payment: ${read.error}`);
  // Without a deposit there is nothing to get back.
  const values = { ...read.payment, ...(read.payment.deposit === 0 && { deposit_returned: null }) };
  const { supabase } = await requireUser();
  // Asking for the row makes it fail when someone else just removed the payment.
  check((await supabase.from("payments").update(values).eq("id", id).select("id").single()).error);
  refresh();
}

export async function setPaymentStatus(id: string, status: PaymentStatus): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.from("payments").update({ status }).eq("id", id)).error);
  refresh();
}

/** Closes a security deposit with what came back, which can be less than all of it. */
export async function setDepositReturned(id: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const deposit_returned = Number(form.get("returned") || 0);
  check((await supabase.from("payments").update({ deposit_returned }).eq("id", id)).error);
  refresh();
}

export async function undoDepositReturned(id: string): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.from("payments").update({ deposit_returned: null }).eq("id", id)).error);
  refresh();
}

export async function removePayment(id: string): Promise<void> {
  const { supabase } = await requireUser();
  await deleteAttachments(supabase, "payment_id", id);
  check((await supabase.from("payments").delete().eq("id", id)).error);
  refresh();
}

export interface PreparedUpload {
  readonly id: string;
  readonly url: string;
}

/** The browser sends the file to `url`, and then calls `saveAttachment` with the ID. */
export async function prepareUpload(paymentId: string, type: string, size: number): Promise<PreparedUpload> {
  if (fileProblem({ type, size }) !== null) throw new Error("File not allowed");
  const { supabase } = await requireUser();
  const id = crypto.randomUUID();
  const { data, error } = await supabase.from("payments").select("event_id").eq("id", paymentId).single();
  if (error) throw new Error(`Could not find the payment: ${error.message}`);
  return { id, url: await uploadUrl(supabase, { id, payment_id: paymentId, event_id: data.event_id }) };
}

export async function saveAttachment(paymentId: string, id: string, name: string): Promise<void> {
  if (!isUuid(id)) throw new Error("Unknown file");
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("payments").select("event_id").eq("id", paymentId).single();
  if (error) throw new Error(`Could not find the payment: ${error.message}`);
  const attachment = { id, payment_id: paymentId, event_id: data.event_id, name: name.slice(0, 200) };
  check((await supabase.from("payment_attachments").insert(attachment)).error);
  refresh();
}

export async function removeAttachment(id: string): Promise<void> {
  const { supabase } = await requireUser();
  await deleteAttachments(supabase, "id", id);
  refresh();
}
