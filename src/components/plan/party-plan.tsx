import Link from "next/link";
import type { ReactElement } from "react";
import { getLanguage, getMessages } from "@/i18n/server";
import type { EventRow, ItemProposal, PlannedItem } from "@/lib/database.types";
import type { VendorType } from "@/lib/vendor-types";
import { groupByType } from "@/utils/group-by-type";
import { IdeaCard } from "./idea-card";
import { VenueCard } from "./venue-card";

interface PartyPlanProps {
  readonly event: EventRow;
  readonly items: ReadonlyArray<PlannedItem>;
  readonly types: ReadonlyArray<VendorType>;
  /** Categories waiting for a moderator in any of the user's parties. */
  readonly proposals: ReadonlyArray<ItemProposal>;
  /** Ideas with payments, which can be cancelled but not removed. */
  readonly paidItemIds: ReadonlySet<string>;
}

export async function PartyPlan(props: PartyPlanProps): Promise<ReactElement> {
  const { event, items, types, proposals, paidItemIds } = props;
  const [language, { party, vendors }] = await Promise.all([getLanguage(), getMessages()]);
  const { plan } = party;
  const addIdeas = (
    <Link href={`/events/${event.id}/add`} className="btn">
      {plan.addIdeas}
    </Link>
  );
  const venue = items.find((item) => item.is_place);
  const others = items.filter((item) => !item.is_place);
  return (
    <section aria-labelledby="plan-heading">
      <h2 id="plan-heading" className="text-2xl font-semibold">
        {plan.title}
      </h2>
      {items.length === 0 ? (
        <div className="mt-3 rounded-xl border-2 border-dashed border-line px-4 py-12 text-center">
          <p className="mb-4 text-muted">{plan.empty}</p>
          {addIdeas}
        </div>
      ) : (
        <>
          {/* One grid for every category, so that small ones don't leave gaps. */}
          <ul className="mt-3 mb-4 grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
            {venue && <VenueCard event={event} item={venue} hasPayments={paidItemIds.has(venue.id)} />}
            {groupByType(others, types, proposals).flatMap(({ type, proposal, items: ideas }) => {
              const category =
                type?.name[language] ?? (proposal ? party.category.waiting(proposal.name) : vendors.type.untyped);
              return ideas.map((item) => (
                <IdeaCard
                  key={item.id}
                  item={item}
                  event={event}
                  category={category}
                  hasPayments={paidItemIds.has(item.id)}
                />
              ));
            })}
          </ul>
          {addIdeas}
        </>
      )}
    </section>
  );
}
