"use client";

import type { ReactElement } from "react";
import { useGuestSelection } from "@/hooks/use-guest-selection";
import { useMessages } from "@/i18n/client";

interface GuestCheckboxProps {
  readonly id: string;
  readonly name: string;
}

export function GuestCheckbox({ id, name }: GuestCheckboxProps): ReactElement {
  const t = useMessages().guests.grouping;
  const { selectedIds, toggle } = useGuestSelection();
  return (
    <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
      <input
        type="checkbox"
        className="size-5 accent-accent"
        aria-label={t.select(name)}
        checked={selectedIds.has(id)}
        onChange={() => toggle(id)}
      />
    </label>
  );
}
