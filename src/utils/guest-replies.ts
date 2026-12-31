import type { GuestRow } from "@/lib/database.types";

export interface GuestReplies {
  /** People who confirmed, counting everyone who comes with each guest. */
  readonly coming: number;
  /** Invitations without a reply yet. */
  readonly waiting: number;
}

export const guestReplies = (guests: ReadonlyArray<Pick<GuestRow, "status" | "party_size">>): GuestReplies => ({
  coming: guests.filter(({ status }) => status === "yes").reduce((sum, { party_size }) => sum + party_size, 0),
  waiting: guests.filter(({ status }) => status === "pending").length,
});
