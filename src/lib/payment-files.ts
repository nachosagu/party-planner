import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, PaymentAttachmentRow } from "./database.types";

const BUCKET = "payment-attachments";

type Client = SupabaseClient<Database>;
type FileLocation = Pick<PaymentAttachmentRow, "id" | "event_id" | "payment_id">;

const pathOf = ({ event_id, payment_id, id }: FileLocation): string => `${event_id}/${payment_id}/${id}`;

function check(error: { message: string } | null): void {
  if (error) throw new Error(`Payment files: ${error.message}`);
}

/** An address the browser can send one file to, without passing through this server. */
export async function uploadUrl(supabase: Client, file: FileLocation): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(pathOf(file));
  if (error) throw error;
  return data.signedUrl;
}

/** An address that opens the file for a minute. */
export async function fileUrl(supabase: Client, file: FileLocation): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(pathOf(file), 60);
  if (error) throw error;
  return data.signedUrl;
}

/**
 * Deletes attachments with their files, which the database can't do by itself. The files go first: if something fails,
 * the list still shows what is left.
 */
export async function deleteAttachments(
  supabase: Client,
  column: "id" | "payment_id" | "event_id",
  value: string,
): Promise<void> {
  // Both the query and storage take up to 1000 at once.
  for (;;) {
    const { data, error } = await supabase
      .from("payment_attachments")
      .select("id, event_id, payment_id")
      .eq(column, value)
      .limit(100);
    check(error);
    if (!data || data.length === 0) return;
    check((await supabase.storage.from(BUCKET).remove(data.map(pathOf))).error);
    const ids = data.map(({ id }) => id);
    check((await supabase.from("payment_attachments").delete().in("id", ids)).error);
  }
}
