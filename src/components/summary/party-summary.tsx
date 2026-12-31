import type { ReactElement } from "react";
import type { Party } from "@/lib/party";
import type { GuestReplies } from "@/utils/guest-replies";
import { partyCost } from "@/utils/party-cost";
import { CostSummary } from "./cost-summary";
import { GuestSummary } from "./guest-summary";
import { PlaceSummary } from "./place-summary";

interface PartySummaryProps {
  readonly party: Party;
  readonly replies: GuestReplies;
}

export function PartySummary({ party, replies }: PartySummaryProps): ReactElement {
  const { event, items, expenses, payments } = party;
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      <PlaceSummary event={event} />
      <CostSummary event={event} cost={partyCost(event, items, expenses, payments)} />
      <GuestSummary event={event} replies={replies} />
    </div>
  );
}
