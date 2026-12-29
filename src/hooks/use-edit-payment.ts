"use client";

import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { editPayment } from "@/app/events/payment-actions";

/** The action refreshes the page, which is where payments are read. */
export function useEditPayment(id: string): UseMutationResult<void, Error, FormData> {
  return useMutation({ mutationFn: (form: FormData) => editPayment(id, form) });
}
