import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense, type ReactElement } from "react";
import { getMessages } from "@/i18n/server";
import { isUuid } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getMessages()).vendors.recommendation.title,
  robots: { index: false },
  referrer: "no-referrer",
});

export default async function RecommendationPage(props: PageProps<"/[lang]/recommend/[token]">): Promise<ReactElement> {
  const { common } = await getMessages();
  return (
    <main className="mx-auto w-full max-w-lg px-5 py-12">
      <Suspense fallback={<p className="text-muted">{common.loading}</p>}>
        <Recommendation params={props.params} />
      </Suspense>
    </main>
  );
}

/** Counts the recommendation and opens the vendor, or asks to sign in first. */
async function Recommendation({ params }: { readonly params: Promise<{ token: string }> }): Promise<ReactElement> {
  const [{ token }, supabase, { vendors }] = await Promise.all([params, createClient(), getMessages()]);
  if (!isUuid(token)) notFound();

  const { data: session } = await supabase.auth.getClaims();
  if (session) {
    const { data: vendorId, error } = await supabase.rpc("open_recommendation", { p_token: token });
    if (error) throw new Error(error.message);
    if (!vendorId) notFound();
    redirect(`/vendors/${vendorId}`);
  }

  const { data: vendor, error } = await supabase.rpc("get_recommendation", { p_token: token });
  if (error) throw new Error(error.message);
  if (!vendor) notFound();
  const { recommendation } = vendors;
  return (
    <>
      <p className="text-muted">{recommendation.intro}</p>
      <h1 className="mt-1 text-4xl font-bold break-words">{vendor.name}</h1>
      <p className="mt-2 break-words text-muted">{vendor.city}</p>
      <Link href={`/login?next=/recommend/${token}`} className="btn mt-8">
        {recommendation.signIn}
      </Link>
    </>
  );
}
