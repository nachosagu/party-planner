"use client";

import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { addAgreedItem } from "@/app/events/agreed-item-actions";

/** The action refreshes the page, which is where agreed items are read. */
export function useAddAgreedItem(eventId: string, itemId: string): UseMutationResult<void, Error, FormData> {
  return useMutation({ mutationFn: (form: FormData) => addAgreedItem(eventId, itemId, form) });
}
