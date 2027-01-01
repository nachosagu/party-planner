"use client";

import { createContext, useContext } from "react";

interface GuestSelectionValue {
  readonly selectedIds: ReadonlySet<string>;
  readonly toggle: (id: string) => void;
}

export const GuestSelectionContext = createContext<GuestSelectionValue | null>(null);

/** Which guests are ticked. Only works inside `GuestSelection`. */
export function useGuestSelection(): GuestSelectionValue {
  const selection = useContext(GuestSelectionContext);
  if (!selection) throw new Error("useGuestSelection needs a GuestSelection around it");
  return selection;
}
