"use client";

import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { createVendor } from "@/app/vendors/actions";
import { vendorKeys } from "@/lib/vendor-queries";
import { vendorTypeKeys } from "@/lib/vendor-type-queries";

/** Adds a vendor and returns its ID. */
export function useCreateVendor(): UseMutationResult<string, Error, FormData> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (form: FormData) => createVendor(form),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: vendorKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: vendorTypeKeys.lists() }),
      ]),
  });
}
