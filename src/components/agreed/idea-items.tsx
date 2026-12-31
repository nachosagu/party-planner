"use client";

import type { ReactElement, ReactNode } from "react";
import { useMessages } from "@/i18n/client";
import type { AgreedItemRow } from "@/lib/database.types";
import type { PartyGuests } from "@/utils/guest-count";
import type { IdeaRef } from "./idea-modal";
import { IdeaSummary } from "./idea-summary";
import { OpenIdea } from "./open-idea";

interface IdeaItemsProps {
  readonly idea: IdeaRef;
  readonly currency: string;
  readonly guests: PartyGuests;
  readonly agreed: ReadonlyArray<AgreedItemRow>;
  /** What it is expected to cost, used while it has no items. */
  readonly estimate: number | null;
  /** Shown in the modal, above the items. */
  readonly header?: ReactNode;
  /** What can be done with the whole idea, shown in the modal. */
  readonly actions?: ReactNode;
}

/** The items of an idea, inside a card that opens them when it is tapped. */
export function IdeaItems({ estimate, header, actions, ...shared }: IdeaItemsProps): ReactElement {
  const { agreed: t } = useMessages();
  const { idea, currency, guests, agreed } = shared;
  return (
    <div role="group" aria-label={t.titleOf(idea.label)}>
      <IdeaSummary label={idea.label} currency={currency} guests={guests} agreed={agreed} estimate={estimate} />
      <OpenIdea {...shared} header={header} actions={actions} coversCard />
    </div>
  );
}
