"use client";

import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { inviteContacts } from "@/app/events/actions";
import type { GuestOption } from "@/utils/guest-options";

/** Invites a contact or a group. The action refreshes the page, which is where the guests are read. */
export function useInviteGuest(eventId: string): UseMutationResult<void, Error, GuestOption> {
  return useMutation({
    mutationFn: ({ kind, id }: GuestOption) => {
      const form = new FormData();
      form.set(kind === "group" ? "group_id" : "contact_id", id);
      return inviteContacts(eventId, form);
    },
  });
}
