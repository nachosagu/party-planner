"use client";

import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { setOfferPricing } from "@/app/vendors/actions";
import { vendorKeys } from "@/lib/vendor-queries";

export function useSetPricing(offerId: string): UseMutationResult<void, Error, FormData> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (form: FormData) => setOfferPricing(offerId, form),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vendorKeys.lists() }),
  });
}
