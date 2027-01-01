"use client";

import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { saveGuestGroup, type GuestGroupChanges } from "@/app/events/actions";

/** Edits a group and updates the party. The action refreshes the page, which is where guests and groups are read. */
export function useSaveGuestGroup(eventId: string, groupId: string): UseMutationResult<void, Error, GuestGroupChanges> {
  return useMutation({ mutationFn: (changes: GuestGroupChanges) => saveGuestGroup(eventId, groupId, changes) });
}
