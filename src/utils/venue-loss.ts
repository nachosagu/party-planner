import type { PlannedItem } from "@/lib/database.types";

/** What the party loses with its venue: its price and items, or also what was paid. */
export type VenueLoss = "nothing" | "details" | "payments";

export function venueLoss({ price, agreed }: Pick<PlannedItem, "price" | "agreed">, hasPayments: boolean): VenueLoss {
  if (hasPayments) return "payments";
  return price !== null || agreed.length > 0 ? "details" : "nothing";
}
