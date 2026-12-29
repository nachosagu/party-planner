"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { vendorTypesOptions } from "@/lib/vendor-type-queries";
import type { VendorType } from "@/lib/vendor-types";

/** Approved types, the most used first. */
export function useVendorTypes(): UseQueryResult<ReadonlyArray<VendorType>> {
  return useQuery(vendorTypesOptions());
}
