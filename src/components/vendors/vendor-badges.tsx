"use client";

import type { ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import type { VendorSource } from "@/lib/database.types";

interface VendorBadgesProps {
  readonly source: VendorSource;
  readonly promoted: boolean;
}

/** Who added the vendor, and whether it pays to be shown first. */
export function VendorBadges({ source, promoted }: VendorBadgesProps): ReactElement {
  const { vendors } = useMessages();
  return (
    <>
      <span className="rounded-md border border-line px-2 py-0.5 text-xs text-muted">{vendors.source[source]}</span>
      {promoted && (
        <span className="rounded-md border border-accent px-2 py-0.5 text-xs font-medium">{vendors.promoted}</span>
      )}
    </>
  );
}
