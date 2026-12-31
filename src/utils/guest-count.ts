import { z } from "zod";
import type { EventRow } from "@/lib/database.types";
import { MAX_PEOPLE } from "./price-ranges";

/** Everyone expected, and how many of them are kids. */
export type PartyGuests = Readonly<Pick<EventRow, "expected_guests" | "expected_kids">>;

/** Only what `PartyGuests` needs, to not send the whole party to the browser. */
export const guestsOf = ({ expected_guests, expected_kids }: PartyGuests): PartyGuests => ({ expected_guests, expected_kids });

export const adultsOf = ({ expected_guests, expected_kids }: PartyGuests): number | null =>
  expected_guests === null ? null : expected_guests - expected_kids;

const typedCount = z.string().trim().regex(/^\d{0,6}$/).transform(Number);

/** Reads `GuestCount`. Null when it isn't a number of people. */
export function readGuestCount(form: FormData): PartyGuests | null {
  const typed = z.object({ adults: typedCount, kids: typedCount }).safeParse({ adults: form.get("adults"), kids: form.get("kids") });
  if (!typed.success) return null;
  const { adults, kids } = typed.data;
  const total = adults + kids;
  if (total > MAX_PEOPLE) return null;
  return { expected_guests: total === 0 ? null : total, expected_kids: kids };
}
