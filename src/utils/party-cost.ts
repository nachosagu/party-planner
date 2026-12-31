import type { EventItemRow, EventRow, ExpenseRow, PaymentRow } from "@/lib/database.types";
import { missingPrices } from "./agreed-items";
import { expectedItemCost, paymentCost, sumMoney, type PaidAmounts } from "./payments";
import { itemCost, type PricedItem } from "./pricing";

export interface PartyCost {
  /** Kept items and other costs at their planned price. */
  readonly planned: number;
  /** Other costs already paid, and everything paid for ideas, also when it was lost. */
  readonly spent: number;
  /** Other costs, at the actual amount once it is known. */
  readonly other: number;
  /** What everything is expected to cost. */
  readonly total: number;
  /** What is expected to be left of the budget. Negative when over it. */
  readonly left: number;
  /** How many kept ideas have no price yet or have items without one. */
  readonly unpriced: number;
}

export function partyCost(
  event: Pick<EventRow, "budget" | "currency" | "expected_guests" | "expected_kids">,
  items: ReadonlyArray<PricedItem & Pick<EventItemRow, "id" | "kept">>,
  expenses: ReadonlyArray<Pick<ExpenseRow, "planned" | "actual">>,
  payments: ReadonlyArray<PaidAmounts & Pick<PaymentRow, "item_id">>,
): PartyCost {
  const priced = items.map((item) => {
    const cost = itemCost(item, event);
    return { ...item, amount: cost.status === "known" ? cost.amount : null };
  });
  const kept = priced.filter((item) => item.kept);
  const expected = priced.map(({ id, kept, amount }) =>
    expectedItemCost(amount, kept, payments.filter((payment) => payment.item_id === id)),
  );
  const other = sumMoney(expenses.map((e) => e.actual ?? e.planned));
  const total = sumMoney([...expected, other]);
  return {
    planned: sumMoney([...kept.map(({ amount }) => amount ?? 0), ...expenses.map((e) => e.planned)]),
    spent: sumMoney([...expenses.map((e) => e.actual ?? 0), ...payments.map(paymentCost)]),
    other,
    total,
    left: sumMoney([event.budget, -total]),
    unpriced: kept.filter(({ amount, agreed = [] }) => amount === null || missingPrices(agreed, event) > 0).length,
  };
}
