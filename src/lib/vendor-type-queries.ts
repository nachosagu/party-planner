import { queryOptions } from "@tanstack/react-query";
import { vendorTypesSchema, type VendorType } from "./vendor-types";

export const vendorTypeKeys = {
  all: ["vendor-types"] as const,
  lists: () => [...vendorTypeKeys.all, "list"] as const,
};

async function fetchVendorTypes(signal: AbortSignal): Promise<ReadonlyArray<VendorType>> {
  const response = await fetch("/api/vendor-types", { signal });
  if (!response.ok) throw new Error(`Loading vendor types failed: ${response.status}`);
  return vendorTypesSchema.parse(await response.json()).types;
}

export const vendorTypesOptions = () =>
  queryOptions({ queryKey: vendorTypeKeys.lists(), queryFn: ({ signal }) => fetchVendorTypes(signal) });
