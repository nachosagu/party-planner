import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { vendorSearchSchema, type VendorIdea } from "./vendors";

export interface VendorFilters {
  readonly text: string;
  /** Null searches every type. */
  readonly typeId: string | null;
}

export const vendorKeys = {
  all: ["vendors"] as const,
  lists: () => [...vendorKeys.all, "list"] as const,
  list: (filters: VendorFilters) => [...vendorKeys.lists(), filters] as const,
};

async function searchVendors({ text, typeId }: VendorFilters, signal: AbortSignal): Promise<ReadonlyArray<VendorIdea>> {
  const params = new URLSearchParams({ q: text, ...(typeId && { type: typeId }) });
  const response = await fetch(`/api/vendors?${params}`, { signal });
  if (!response.ok) throw new Error(`Vendor search failed: ${response.status}`);
  return vendorSearchSchema.parse(await response.json()).ideas;
}

export const vendorSearchOptions = (filters: VendorFilters) =>
  queryOptions({
    queryKey: vendorKeys.list(filters),
    queryFn: ({ signal }) => searchVendors(filters, signal),
    // Keeps the last results on screen while the next ones load, instead of flashing at every letter.
    placeholderData: keepPreviousData,
  });
