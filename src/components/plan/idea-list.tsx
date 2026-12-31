import Link from "next/link";
import type { ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import { formatMoney } from "@/lib/format";
import type { VendorIdea } from "@/lib/vendors";
import { isVendorItself, labelWithVendor } from "@/utils/item-label";
import { estimatedCost, type PartySize } from "@/utils/pricing";
import { isPromoted } from "@/utils/place-promoted";
import { SubmitButton } from "../submit-button";
import { PriceText } from "../vendors/price-text";
import { VendorBadges } from "../vendors/vendor-badges";

interface IdeaListProps {
  readonly ideas: ReadonlyArray<VendorIdea>;
  readonly party: PartySize;
  readonly onAdd: (idea: VendorIdea) => Promise<void>;
}

export function IdeaList({ ideas, party, onAdd }: IdeaListProps): ReactElement {
  const { party: t } = useMessages();
  return (
    <ul aria-label={t.ideas.list} className="grid gap-3 sm:grid-cols-2">
      {ideas.map((idea) => (
        <IdeaCard key={idea.offerId} idea={idea} party={party} onAdd={onAdd} />
      ))}
    </ul>
  );
}

interface IdeaCardProps {
  readonly idea: VendorIdea;
  readonly party: PartySize;
  readonly onAdd: (idea: VendorIdea) => Promise<void>;
}

function IdeaCard({ idea, party, onAdd }: IdeaCardProps): ReactElement {
  const { party: t, vendors } = useMessages();
  const { name, vendorId, vendorName, city, currency, priceFrom, pricing, recommendations, source } = idea;
  const cost = estimatedCost({ price: null, pricing, pricing_currency: currency, quantity: 1 }, party);
  return (
    <li className="card flex items-start justify-between gap-3">
      <div className="min-w-0">
        {!isVendorItself(name, vendorName) && <p className="font-medium break-words">{name}</p>}
        <Link href={`/vendors/${vendorId}`} className="inline-flex min-h-11 min-w-11 items-center underline">
          <span className="min-w-0 break-words">{vendorName}</span>
        </Link>
        <p className="text-sm break-words text-muted">{city}</p>
        <p className="text-sm text-muted empty:hidden">
          <PriceText pricing={pricing} priceFrom={priceFrom} currency={currency} />
        </p>
        {/* A price per item is already what one costs. */}
        {pricing?.kind !== "item" && cost.status === "known" && party.expected_guests !== null && (
          <p className="text-sm font-medium">
            {vendors.pricing.forParty(formatMoney(cost.amount, currency), party.expected_guests)}
          </p>
        )}
        {recommendations > 0 && <p className="text-sm text-muted">{vendors.recommendations(recommendations)}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <VendorBadges source={source} promoted={isPromoted(idea, new Date())} />
        </div>
      </div>
      <form action={() => onAdd(idea)}>
        <SubmitButton className="btn-secondary min-w-11" aria-label={t.ideas.add(labelWithVendor(name, vendorName, t))}>
          <span aria-hidden="true" className="text-accent">
            +
          </span>
        </SubmitButton>
      </form>
    </li>
  );
}
