import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MapLink } from "@/components/map-link";
import { getLanguage, getMessages } from "@/i18n/server";
import { formatDate, isUuid } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { RsvpForm } from "./rsvp-form";

// The link itself grants access, so keep it out of search engines and referrers.
export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getMessages()).guests.rsvp.pageTitle,
  robots: { index: false },
  referrer: "no-referrer",
});

export default async function RsvpPage(props: PageProps<"/[lang]/rsvp/[token]">) {
  const { rsvp } = (await getMessages()).guests;
  return (
    <main className="mx-auto w-full max-w-lg px-5 py-12">
      <Suspense fallback={<p className="text-muted">{rsvp.opening}</p>}>
        <InvitationDetails {...props} />
      </Suspense>
    </main>
  );
}

async function InvitationDetails({ params, searchParams }: PageProps<"/[lang]/rsvp/[token]">) {
  const [{ token }, { saved }, language, { guests }] = await Promise.all([
    params,
    searchParams,
    getLanguage(),
    getMessages(),
  ]);
  if (!isUuid(token)) notFound();
  const supabase = await createClient();
  const { data: invitation, error } = await supabase.rpc("get_invitation", { p_token: token });
  if (error) throw new Error(error.message);
  if (!invitation) notFound();

  return (
    <>
      <p className="text-muted">{invitation.guest ? guests.rsvp.invitedNamed(invitation.guest.name) : guests.rsvp.invited}</p>
      <h1 className="mt-1 text-4xl font-bold break-words">{invitation.title}</h1>
      <p className="mt-4 font-medium">{formatDate(invitation.starts_at, language)}</p>
      {invitation.location && <p className="break-words">{invitation.location}</p>}
      <MapLink location={invitation.location} placeId={invitation.location_place_id} />
      {invitation.description && (
        <p className="mt-4 whitespace-pre-line break-words text-muted">{invitation.description}</p>
      )}
      {saved && invitation.guest && (
        <p role="status" className="card mt-6 border-accent">
          {guests.rsvp.saved}
        </p>
      )}
      <div className="mt-8">
        <RsvpForm key={token} token={token} guest={invitation.guest} />
      </div>
    </>
  );
}
