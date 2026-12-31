"use client";

import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { vendorKeys } from "@/lib/vendor-queries";
import { vendorTypeKeys } from "@/lib/vendor-type-queries";

/** Saves a form with a `PlaceInput`. A venue chosen there also becomes a vendor, so searches start over. */
export function useSetPlace(save: (form: FormData) => Promise<void>): UseMutationResult<void, Error, FormData> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: vendorKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: vendorTypeKeys.lists() }),
      ]),
  });
}
