import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactElement } from "react";
import { recommendVendor } from "@/app/vendors/actions";
import { AddOffer } from "@/components/vendors/add-offer";
import { RecommendButton } from "@/components/vendors/recommend-button";
import { VendorBadges } from "@/components/vendors/vendor-badges";
import { VendorDetails } from "@/components/vendors/vendor-details";
import { getLanguage, getMessages } from "@/i18n/server";
import { formatMoney, isUuid } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";
import { loadVendorTypes } from "@/lib/vendor-types";
import { isPromoted } from "@/utils/place-promoted";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).vendors.page.title });

export default async function VendorPage({ params }: PageProps<"/[lang]/vendors/[id]">): Promise<ReactElement> {
  const { common } = await getMessages();
  return (
    <Suspense fallback={<p className="text-muted">{common.loading}</p>}>
      <VendorProfile params={params} />
    </Suspense>
  );
}

async function VendorProfile({ params }: { readonly params: Promise<{ id: string }> }): Promise<ReactElement> {
  const [{ id }, { supabase }, language, { vendors: t }] = await Promise.all([
    params,
    requireUser(),
    getLanguage(),
    getMessages(),
  ]);
  if (!isUuid(id)) notFound();

  const [vendor, offers, isMine, proposals, types] = await Promise.all([
    supabase
      .from("vendors")
      .select("name, city, phone, email, website, instagram, address, hours, description, currency, source, recommendations, promoted_until")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("vendor_offers").select("id, name, price_from, type_id").eq("vendor_id", id).order("created_at"),
    supabase.rpc("is_my_vendor", { p_vendor_id: id }),
    supabase.rpc("my_type_proposals", { p_vendor_id: id }),
    loadVendorTypes(supabase),
  ]);
  const error = vendor.error ?? offers.error ?? isMine.error ?? proposals.error;
  if (error) throw new Error(error.message);
  if (!vendor.data) notFound();

  const { name, city, currency, source, recommendations, promoted_until } = vendor.data;
  const typeName = (typeId: string | null): string =>
    types.find((type) => type.id === typeId)?.name[language] ?? t.type.untyped;
  const proposedName = (offerId: string): string | undefined =>
    proposals.data?.find((proposal) => proposal.offer_id === offerId)?.name;
  return (
    <div className="grid max-w-xl gap-8">
      <header>
        <h1 className="text-3xl font-bold break-words">{name}</h1>
        <p className="mt-1 break-words text-muted">{city}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <VendorBadges source={source} promoted={isPromoted({ promotedUntil: promoted_until }, new Date())} />
          <span className="text-sm text-muted">{t.recommendations(recommendations)}</span>
        </div>
      </header>
      <VendorDetails vendorId={id} details={vendor.data} isMine={isMine.data === true} />
      <section aria-labelledby="offers-heading">
        <h2 id="offers-heading" className="text-xl font-semibold">
          {t.page.offers}
        </h2>
        <ul className="mt-2 divide-y divide-line">
          {offers.data?.map((offer) => (
            <li key={offer.id} className="flex justify-between gap-3 py-3">
              <div className="min-w-0 break-words">
                <p>{offer.name}</p>
                <p className="text-sm text-muted">{typeName(offer.type_id)}</p>
                {proposedName(offer.id) && (
                  <p className="text-sm text-muted">{t.type.waiting(proposedName(offer.id) ?? "")}</p>
                )}
              </div>
              {offer.price_from !== null && (
                <span className="shrink-0 text-muted">{t.from(formatMoney(offer.price_from, currency, language))}</span>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-3">
          <AddOffer vendorId={id} />
        </div>
      </section>
      {/* Recommending your own store would not count. */}
      {!(source === "store" && isMine.data) && <RecommendButton recommend={recommendVendor.bind(null, id)} />}
    </div>
  );
}
