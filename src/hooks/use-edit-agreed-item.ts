"use client";

import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { editAgreedItem } from "@/app/events/agreed-item-actions";

/** The action refreshes the page, which is where agreed items are read. */
export function useEditAgreedItem(id: string): UseMutationResult<void, Error, FormData> {
  return useMutation({ mutationFn: (form: FormData) => editAgreedItem(id, form) });
}
