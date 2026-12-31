"use client";

import type { ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import type { AgreedItemRow } from "@/lib/database.types";
import type { PartyGuests } from "@/utils/guest-count";
import type { IdeaRef } from "./idea-modal";
import { IdeaSummary } from "./idea-summary";
import { OpenIdea } from "./open-idea";

interface AgreedItemsProps {
  readonly idea: IdeaRef;
  readonly currency: string;
  readonly guests: PartyGuests;
  readonly agreed: ReadonlyArray<AgreedItemRow>;
}

/** What is planned for an idea or agreed on with its vendor, with a button to change it. */
export function AgreedItems(props: AgreedItemsProps): ReactElement {
  const { agreed: t } = useMessages();
  const { idea, currency, guests, agreed } = props;
  return (
    <div role="group" aria-label={t.titleOf(idea.label)}>
      {agreed.length > 0 && (
        <IdeaSummary label={idea.label} currency={currency} guests={guests} agreed={agreed} estimate={null} />
      )}
      <OpenIdea {...props} />
    </div>
  );
}
