import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Payment } from "@/utils/payments";
import { loadAgreedItems } from "./agreed-items";
import type { Database, EventRow, ExpenseRow, PlannedItem } from "./database.types";
import { loadPayments } from "./payments";

export interface Party {
  readonly event: EventRow;
  readonly items: ReadonlyArray<PlannedItem>;
  readonly expenses: ReadonlyArray<ExpenseRow>;
  readonly payments: ReadonlyArray<Payment>;
}

/** A party with its ideas and everything that counts towards its cost. Null when the user can't see it. */
export async function loadParty(supabase: SupabaseClient<Database>, id: string): Promise<Party | null> {
  const [event, items, expenses, payments, agreed] = await Promise.all([
    supabase.from("events").select("*").eq("id", id).maybeSingle(),
    supabase.from("event_items").select("*").eq("event_id", id).order("created_at"),
    supabase.from("expenses").select("*").eq("event_id", id).order("created_at"),
    loadPayments(supabase, id),
    loadAgreedItems(supabase, id),
  ]);
  const error = event.error ?? items.error ?? expenses.error;
  if (error) throw new Error(error.message);
  if (!event.data) return null;
  return {
    // TODO: use event.data as it is once the hosted database has 20261231000000_guest_prices.sql.
    event: { ...event.data, expected_kids: event.data.expected_kids ?? 0 },
    items: (items.data ?? []).map((item) => ({ ...item, agreed: agreed.filter((entry) => entry.item_id === item.id) })),
    expenses: expenses.data ?? [],
    payments,
  };
}
