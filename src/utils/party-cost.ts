import type { EventItemRow, EventRow, ExpenseRow } from "@/lib/database.types";
import { itemCost, type PricedItem } from "./pricing";

export interface PartyCost {
  /** Kept items, the place and other costs at their planned price. */
  readonly planned: number;
  readonly spent: number;
  /** Other costs, at the actual amount once it is known. */
  readonly other: number;
  /** What everything is expected to cost. */
  readonly total: number;
  /** What is expected to be left of the budget. Negative when over it. */
  readonly left: number;
  /** How many kept items, including the place, have no price yet. */
  readonly unpriced: number;
}

const sum = (amounts: ReadonlyArray<number>): number => amounts.reduce((total, amount) => total + amount, 0);

export function partyCost(
  event: Pick<EventRow, "budget" | "location" | "place_price" | "currency" | "expected_guests">,
  items: ReadonlyArray<PricedItem & Pick<EventItemRow, "kept">>,
  expenses: ReadonlyArray<Pick<ExpenseRow, "planned" | "actual">>,
): PartyCost {
  const prices = items
    .filter((item) => item.kept)
    .map((item) => {
      const cost = itemCost(item, event);
      return cost.status === "known" ? cost.amount : null;
    });
  if (event.location) prices.push(event.place_price);
  const priced = sum(prices.map((price) => price ?? 0));
  const other = sum(expenses.map((e) => e.actual ?? e.planned));
  return {
    planned: priced + sum(expenses.map((e) => e.planned)),
    spent: sum(expenses.map((e) => e.actual ?? 0)),
    other,
    total: priced + other,
    left: event.budget - priced - other,
    unpriced: prices.filter((price) => price === null).length,
  };
}
