"use client";

import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { addPayment } from "@/app/events/payment-actions";

/** Adds a payment and returns its ID. The action refreshes the page, which is where payments are read. */
export function useAddPayment(eventId: string, itemId: string): UseMutationResult<string, Error, FormData> {
  return useMutation({ mutationFn: (form: FormData) => addPayment(eventId, itemId, form) });
}
