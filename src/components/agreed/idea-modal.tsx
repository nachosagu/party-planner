"use client";

import { useState, type ReactElement, type ReactNode } from "react";
import { useMessages } from "@/i18n/client";
import type { AgreedItemRow } from "@/lib/database.types";
import type { PartyGuests } from "@/utils/guest-count";
import { Modal } from "../modal";
import { AddAgreedItem } from "./add-agreed-item";
import { EditAgreedItem } from "./edit-agreed-item";
import { IdeaItemRow } from "./idea-item-row";

export interface IdeaRef {
  readonly id: string;
  readonly eventId: string;
  readonly label: string;
}

export interface IdeaModalProps {
  readonly idea: IdeaRef;
  readonly currency: string;
  readonly guests: PartyGuests;
  readonly agreed: ReadonlyArray<AgreedItemRow>;
  /** Shown above the items. */
  readonly header?: ReactNode;
  /** What can be done with the whole idea, shown below its items. */
  readonly actions?: ReactNode;
  readonly onClose: () => void;
}

type View = { readonly kind: "list" } | { readonly kind: "add" } | { readonly kind: "edit"; readonly id: string };
const LIST: View = { kind: "list" };

/** Where the items of an idea are added, changed and removed. */
export function IdeaModal({ idea, currency, guests, agreed, header, actions, onClose }: IdeaModalProps): ReactElement {
  const { agreed: t, common } = useMessages();
  const [view, setView] = useState<View>(agreed.length === 0 && !header ? { kind: "add" } : LIST);
  const showList = (): void => setView(LIST);
  const shared = { currency, guests, onClose: showList };
  // Once it is removed, there is only the list to go back to.
  const edited = view.kind === "edit" ? agreed.find(({ id }) => id === view.id) : undefined;

  function content(): ReactElement {
    if (edited) return <EditAgreedItem key={edited.id} item={edited} {...shared} />;
    if (view.kind === "add") return <AddAgreedItem eventId={idea.eventId} itemId={idea.id} {...shared} />;
    return (
      <div className="grid gap-4">
        {header}
        {agreed.length === 0 ? (
          <p className="text-sm text-muted">{t.hint}</p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {agreed.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="flex min-h-11 w-full cursor-pointer items-center gap-3 py-2"
                  aria-label={common.editNamed(item.description)}
                  onClick={() => setView({ kind: "edit", id: item.id })}
                >
                  <IdeaItemRow item={item} currency={currency} guests={guests} />
                  <span aria-hidden="true" className="text-muted">
                    ›
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="btn justify-self-start" autoFocus onClick={() => setView({ kind: "add" })}>
          {t.add}
        </button>
      </div>
    );
  }

  return (
    <Modal label={t.titleOf(idea.label)} heading={idea.label} onClose={onClose}>
      {content()}
      {actions && !edited && (view.kind !== "add" || agreed.length === 0) && (
        <div className="mt-6 border-t border-line pt-2">{actions}</div>
      )}
    </Modal>
  );
}
