"use client";

import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { groupGuests } from "@/app/events/actions";

interface NewGuestGroup {
  readonly name: string;
  readonly guestIds: ReadonlyArray<string>;
}

/** Saves guests as a group. The action refreshes the page, which is where guests and groups are read. */
export function useGroupGuests(eventId: string): UseMutationResult<void, Error, NewGuestGroup> {
  return useMutation({ mutationFn: ({ name, guestIds }: NewGuestGroup) => groupGuests(eventId, [...guestIds], name) });
}
