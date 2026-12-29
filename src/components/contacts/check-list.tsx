"use client";

import type { ReactElement } from "react";
import { useMessages } from "@/i18n/client";

const MAX_SHOWN = 50;

export interface CheckListItem {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
}

interface CheckListProps {
  readonly items: ReadonlyArray<CheckListItem>;
  readonly checkedIds: ReadonlySet<string>;
  readonly onToggle: (id: string) => void;
}

/** Scrollable checkboxes. Long lists are cut short, so pair it with a search field. */
export function CheckList({ items, checkedIds, onToggle }: CheckListProps): ReactElement {
  const { contacts } = useMessages();
  return (
    <div className="max-h-72 overflow-y-auto">
      {items.slice(0, MAX_SHOWN).map(({ id, name, detail }) => (
        <label key={id} className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-accent"
            checked={checkedIds.has(id)}
            onChange={() => onToggle(id)}
          />
          <span className="min-w-0 break-words">
            {name}
            {detail && <span className="block text-sm text-muted"> {detail}</span>}
          </span>
        </label>
      ))}
      {items.length > MAX_SHOWN && (
        <p className="py-2 text-sm text-muted">{contacts.showing(MAX_SHOWN, items.length)}</p>
      )}
      {items.length === 0 && <p className="py-2 text-sm text-muted">{contacts.nobodyFound}</p>}
    </div>
  );
}

/** A copy of the set with the ID added, or removed if it was there. */
export function toggled(ids: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(ids);
  if (!next.delete(id)) next.add(id);
  return next;
}
