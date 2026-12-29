"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/supabase/server";

// The database only lets moderators make these decisions.

const text = (form: FormData, key: string): string => String(form.get(key) ?? "").trim();

function check(error: { message: string } | null): void {
  if (error) throw new Error(`Could not save: ${error.message}`);
}

/** Returns true when another type already has one of the names. */
export async function approveType(proposalId: string, _taken: boolean, form: FormData): Promise<boolean> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("approve_type_proposal", {
    p_proposal_id: proposalId,
    p_name_es: text(form, "name_es"),
    p_name_en: text(form, "name_en"),
  });
  if (error?.code === "23505") return true;
  check(error);
  refresh();
  return false;
}

export async function mergeType(proposalId: string, form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("merge_type_proposal", { p_proposal_id: proposalId, p_type_id: text(form, "type_id") });
  check(error);
  refresh();
}

export async function decideChange(changeId: string, accept: boolean): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.rpc("decide_vendor_change", { p_change_id: changeId, p_accept: accept })).error);
  refresh();
}

export async function undoChange(changeId: string): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.rpc("undo_vendor_change", { p_change_id: changeId })).error);
  refresh();
}

export async function rejectType(proposalId: string): Promise<void> {
  const { supabase } = await requireUser();
  check((await supabase.rpc("reject_type_proposal", { p_proposal_id: proposalId })).error);
  refresh();
}
