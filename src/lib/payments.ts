import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Payment } from "@/utils/payments";
import type { Database } from "./database.types";

/** What was paid for a party, oldest first, with the files of each payment. */
export async function loadPayments(supabase: SupabaseClient<Database>, eventId: string): Promise<ReadonlyArray<Payment>> {
  const [payments, attachments] = await Promise.all([
    supabase.from("payments").select("*").eq("event_id", eventId).order("paid_on").order("created_at"),
    supabase.from("payment_attachments").select("id, name, payment_id").eq("event_id", eventId).order("created_at"),
  ]);
  const error = payments.error ?? attachments.error;
  if (error) throw new Error(error.message);
  return (payments.data ?? []).map((payment) => ({
    ...payment,
    attachments: (attachments.data ?? []).filter((file) => file.payment_id === payment.id),
  }));
}
