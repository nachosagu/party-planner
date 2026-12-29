import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactElement } from "react";
import { ChangeReview } from "@/components/moderation/change-review";
import { TypeReview } from "@/components/moderation/type-review";
import { getMessages } from "@/i18n/server";
import { requireUser } from "@/lib/supabase/server";
import { loadVendorTypes } from "@/lib/vendor-types";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).moderation.title });

export default async function ModerationPage(): Promise<ReactElement> {
  const { common } = await getMessages();
  return (
    <Suspense fallback={<p className="text-muted">{common.loading}</p>}>
      <Moderation />
    </Suspense>
  );
}

async function Moderation(): Promise<ReactElement> {
  const [{ supabase }, { moderation }] = await Promise.all([requireUser(), getMessages()]);
  const { data: isModerator, error } = await supabase.rpc("is_moderator");
  if (error) throw new Error(error.message);
  if (!isModerator) notFound();

  const [proposals, changes, types] = await Promise.all([
    supabase.rpc("list_type_proposals"),
    supabase.rpc("list_vendor_changes"),
    loadVendorTypes(supabase),
  ]);
  if (proposals.error) throw new Error(proposals.error.message);
  if (changes.error) throw new Error(changes.error.message);
  return (
    <div className="grid gap-10">
      <h1 className="text-3xl font-bold">{moderation.title}</h1>
      <ChangeReview changes={changes.data} />
      <TypeReview proposals={proposals.data} types={types} />
    </div>
  );
}
