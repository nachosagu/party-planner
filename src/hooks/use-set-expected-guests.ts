"use client";

import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { setExpectedGuests } from "@/app/events/actions";

/** The action refreshes the page, which is where the party is read. */
export function useSetExpectedGuests(eventId: string): UseMutationResult<void, Error, FormData> {
  return useMutation({
    mutationFn: (form: FormData) => setExpectedGuests(eventId, form),
    // One at a time, so that the last change is also the last one saved.
    scope: { id: `expected-guests-${eventId}` },
  });
}
