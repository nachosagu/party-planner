"use client";

import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { addVendorOffer, type AddOfferResult } from "@/app/vendors/actions";
import { vendorKeys } from "@/lib/vendor-queries";
import { vendorTypeKeys } from "@/lib/vendor-type-queries";

export function useAddOffer(vendorId: string): UseMutationResult<AddOfferResult, Error, FormData> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (form: FormData) => addVendorOffer(vendorId, form),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: vendorKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: vendorTypeKeys.lists() }),
      ]),
  });
}
