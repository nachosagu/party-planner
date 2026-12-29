import Link from "next/link";
import type { ReactElement } from "react";
import { useLanguage, useMessages } from "@/i18n/client";
import { formatMoney } from "@/lib/format";
import type { VendorIdea } from "@/lib/vendors";
import { isPromoted } from "@/utils/place-promoted";
import { SubmitButton } from "../submit-button";
import { VendorBadges } from "../vendors/vendor-badges";

interface IdeaListProps {
  readonly ideas: ReadonlyArray<VendorIdea>;
  readonly onAdd: (idea: VendorIdea) => Promise<void>;
}

export function IdeaList({ ideas, onAdd }: IdeaListProps): ReactElement {
  const { party } = useMessages();
  return (
    <ul aria-label={party.ideas.list} className="grid gap-3 sm:grid-cols-2">
      {ideas.map((idea) => (
        <IdeaCard key={idea.offerId} idea={idea} onAdd={onAdd} />
      ))}
    </ul>
  );
}

interface IdeaCardProps {
  readonly idea: VendorIdea;
  readonly onAdd: (idea: VendorIdea) => Promise<void>;
}

function IdeaCard({ idea, onAdd }: IdeaCardProps): ReactElement {
  const language = useLanguage();
  const { party, vendors } = useMessages();
  const { name, vendorId, vendorName, city, currency, priceFrom, recommendations, source } = idea;
  return (
    <li className="card flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="font-medium break-words">{name}</p>
        <Link href={`/vendors/${vendorId}`} className="inline-flex min-h-11 min-w-11 items-center underline">
          <span className="min-w-0 break-words">{vendorName}</span>
        </Link>
        <p className="text-sm break-words text-muted">
          {city}
          {priceFrom !== null && ` · ${vendors.from(formatMoney(priceFrom, currency, language))}`}
        </p>
        {recommendations > 0 && <p className="text-sm text-muted">{vendors.recommendations(recommendations)}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <VendorBadges source={source} promoted={isPromoted(idea, new Date())} />
        </div>
      </div>
      <form action={() => onAdd(idea)}>
        <SubmitButton className="btn-secondary min-w-11" aria-label={party.ideas.add(party.itemFrom(name, vendorName))}>
          <span aria-hidden="true" className="text-accent">
            +
          </span>
        </SubmitButton>
      </form>
    </li>
  );
}
