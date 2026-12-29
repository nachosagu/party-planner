import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense, type ReactElement } from "react";
import { getLanguage, getMessages } from "@/i18n/server";
import { formatDate, isUuid } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { JoinForm } from "./join-form";

// The link itself grants access, so keep it out of search engines and referrers.
export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getMessages()).collaborators.join.pageTitle,
  robots: { index: false },
  referrer: "no-referrer",
});

export default async function JoinPage(props: PageProps<"/[lang]/join/[token]">): Promise<ReactElement> {
  const { common } = await getMessages();
  return (
    <main className="mx-auto w-full max-w-lg px-5 py-12">
      <Suspense fallback={<p className="text-muted">{common.loading}</p>}>
        <Collaboration params={props.params} />
      </Suspense>
    </main>
  );
}

/** Asks to sign in and then to join. Opens the party for people who are already planning it. */
async function Collaboration({ params }: { readonly params: Promise<{ token: string }> }): Promise<ReactElement> {
  const [{ token }, supabase, language, messages] = await Promise.all([
    params,
    createClient(),
    getLanguage(),
    getMessages(),
  ]);
  if (!isUuid(token)) notFound();

  const { data: session } = await supabase.auth.getClaims();
  if (session) {
    // Row-level security only finds the party for its planners.
    const planned = await supabase.from("events").select("id").eq("collaborator_token", token).maybeSingle();
    if (planned.error) throw new Error(planned.error.message);
    if (planned.data) redirect(`/events/${planned.data.id}`);
  }

  const { data: party, error } = await supabase.rpc("get_collaboration", { p_token: token });
  if (error) throw new Error(error.message);
  if (!party) notFound();
  const { join } = messages.collaborators;
  const googleName: unknown = session?.claims.user_metadata?.full_name;
  return (
    <>
      <p className="text-muted">{join.intro}</p>
      <h1 className="mt-1 text-4xl font-bold break-words">{party.title}</h1>
      <p className="mt-4 font-medium">{formatDate(party.starts_at, language)}</p>
      {session ? (
        <JoinForm token={token} suggestedName={typeof googleName === "string" ? googleName.slice(0, 100) : ""} />
      ) : (
        <Link href={`/login?next=/join/${token}`} className="btn mt-8">
          {join.signIn}
        </Link>
      )}
    </>
  );
}
