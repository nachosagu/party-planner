"use client";

import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { addFromCategory, type AddFromCategoryResult } from "@/app/events/actions";
import { vendorTypeKeys } from "@/lib/vendor-type-queries";

/** Saves a form with a `name`, and a `type_id` or `proposed_type`. The action refreshes the page with the plan. */
export function useAddFromCategory(eventId: string): UseMutationResult<AddFromCategoryResult, Error, FormData> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (form: FormData) => addFromCategory(eventId, form),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vendorTypeKeys.lists() }),
  });
}
