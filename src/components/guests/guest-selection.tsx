"use client";

import { useRef, useState, type ReactElement, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { GuestSelectionContext } from "@/hooks/use-guest-selection";
import { useMessages } from "@/i18n/client";
import { toggled } from "../contacts/check-list";
import { GroupGuestsDialog } from "./group-guests-dialog";

export interface SelectableGuest {
  readonly id: string;
  readonly name: string;
}

interface GuestSelectionProps {
  readonly eventId: string;
  /** Guests with a checkbox. */
  readonly guests: ReadonlyArray<SelectableGuest>;
  /** The guest list, with a `GuestCheckbox` for each of `guests`. */
  readonly children: ReactNode;
}

/** Lets the user tick guests in the list and save them as a group. */
export function GuestSelection({ eventId, guests, children }: GuestSelectionProps): ReactElement {
  const t = useMessages().guests.grouping;
  const groupButton = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const [tickedIds, setTickedIds] = useState<ReadonlySet<string>>(new Set());
  const [isNaming, setIsNaming] = useState(false);
  const [saved, setSaved] = useState("");
  // Someone ticked may have been removed from the party since.
  const selected = guests.filter(({ id }) => tickedIds.has(id));

  function toggle(id: string): void {
    setTickedIds(toggled(tickedIds, id));
    setSaved("");
  }

  // What gets the focus can't have it while the dialog is still open.
  function cancel(): void {
    flushSync(() => setIsNaming(false));
    groupButton.current?.focus();
  }

  function finish(name: string): void {
    flushSync(() => {
      setIsNaming(false);
      setTickedIds(new Set());
      setSaved(name);
    });
    status.current?.focus();
  }

  return (
    <GuestSelectionContext value={{ selectedIds: tickedIds, toggle }}>
      {children}
      <p ref={status} role="status" tabIndex={-1} className="mt-4 break-words text-muted empty:hidden">
        {saved && t.saved(saved)}
      </p>
      {selected.length > 1 && (
        <div className="card sticky bottom-2 z-10 mt-4 flex flex-wrap items-center gap-3 shadow-lg">
          <p role="status" className="flex-1 font-medium whitespace-nowrap">
            {t.selected(selected.length)}
          </p>
          <button ref={groupButton} type="button" className="btn" onClick={() => setIsNaming(true)}>
            {t.group}
          </button>
          <button type="button" className="btn-link" onClick={() => setTickedIds(new Set())}>
            {t.clear}
          </button>
        </div>
      )}
      {isNaming && <GroupGuestsDialog eventId={eventId} guests={selected} onSaved={finish} onClose={cancel} />}
    </GuestSelectionContext>
  );
}
