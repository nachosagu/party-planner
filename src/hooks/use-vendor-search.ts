"use client";

import { useQuery } from "@tanstack/react-query";
import { vendorSearchOptions, type VendorFilters } from "@/lib/vendor-queries";
import type { VendorIdea } from "@/lib/vendors";
import { useDebounced } from "./use-debounced";

export type VendorSearch =
  | { readonly status: "loading" }
  | { readonly status: "failed"; readonly retry: () => void }
  | {
      readonly status: "found";
      readonly ideas: ReadonlyArray<VendorIdea>;
      /** What the results are for, which can be slightly behind what is typed. Null while newer ones load. */
      readonly text: string | null;
    };

/** Searches once the user pauses typing. */
export function useVendorSearch({ text, typeId }: VendorFilters): VendorSearch {
  const settledText = useDebounced(text, 250);
  const { data, isError, isPlaceholderData, refetch } = useQuery(vendorSearchOptions({ text: settledText, typeId }));
  if (isError) return { status: "failed", retry: () => void refetch() };
  if (!data) return { status: "loading" };
  return { status: "found", ideas: data, text: isPlaceholderData ? null : settledText };
}
