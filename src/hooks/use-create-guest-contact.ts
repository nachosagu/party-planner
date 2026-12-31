"use client";

import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { useState } from "react";
import { createGuestContact } from "@/app/contacts/actions";

/** Saves a new contact and invites them. Trying again after an error saves the same contact, not another one. */
export function useCreateGuestContact(eventId: string): UseMutationResult<void, Error, FormData> {
  const [contactId] = useState(() => crypto.randomUUID());
  return useMutation({ mutationFn: (form: FormData) => createGuestContact(eventId, contactId, form) });
}
