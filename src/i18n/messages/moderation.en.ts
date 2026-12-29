import { count } from "../plural";
import type { moderationEs } from "./moderation.es";

export const moderationEn: typeof moderationEs = {
  title: "Moderation",
  changes: "Suggested changes",
  accept: "Accept",
  additions: "Latest additions",
  noAdditions: "Nobody has added anything yet.",
  newOffer: "New offer",
  undo: "Undo",
  proposed: "Proposed types",
  proposedHint: "What most people propose goes first. Vendors stay untyped until you decide.",
  nothingPending: "Nothing is waiting.",
  approved: "Approved types",
  rejected: "Rejected types",
  people: (n) => count(n, "person", "people"),
  vendors: (n) => count(n, "vendor", "vendors"),
  nameEs: "Name in Spanish",
  nameEn: "Name in English",
  approve: "Approve",
  taken: "A type already has that name. Use “Same as” to merge them.",
  sameAs: "Same as",
  chooseType: "Choose a type",
  merge: "Merge",
  reject: "Reject",
};
