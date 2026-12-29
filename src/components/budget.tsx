import type { ReactElement } from "react";
import { addExpense, setExpenseActual } from "@/app/events/actions";
import type { EventItemRow, EventRow, ExpenseRow } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";
import { partyCost } from "@/utils/party-cost";
import { FoldSection } from "./fold-section";
import { RemoveItem } from "./remove-item";
import { SubmitButton } from "./submit-button";

interface BudgetProps {
  readonly event: EventRow;
  readonly items: ReadonlyArray<EventItemRow>;
  readonly expenses: ReadonlyArray<ExpenseRow>;
}

export function Budget({ event, items, expenses }: BudgetProps): ReactElement {
  const money = (n: number) => formatMoney(n, event.currency);
  const { planned, spent, left } = partyCost(event, items, expenses);
  const isEmpty = event.budget === 0 && planned === 0 && expenses.length === 0;
  return (
    <FoldSection heading="Budget" summary={isEmpty ? "Not set" : money(event.budget)} isEmpty={isEmpty}>
      <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          ["Budget", money(event.budget)],
          ["Planned", money(planned)],
          ["Spent", money(spent)],
          [left < 0 ? "Over budget" : "Expected to be left", money(Math.abs(left))],
        ].map(([label, value], i) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className={`text-lg font-semibold tabular-nums ${i === 3 && left < 0 ? "text-danger" : ""}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-4 divide-y divide-line">
        {expenses.map((expense) => (
          <li key={expense.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-40 flex-1">
              <p className="font-medium break-words">{expense.label}</p>
              <p className="text-sm text-muted">Planned {money(expense.planned)}</p>
            </div>
            <form action={setExpenseActual.bind(null, expense.id)} className="flex gap-2">
              <input
                key={expense.actual}
                className="input w-32"
                type="number"
                name="actual"
                min="0"
                max="9999999999"
                step="0.01"
                defaultValue={expense.actual ?? ""}
                placeholder="Actual cost"
                aria-label={`Actual cost of ${expense.label}`}
              />
              <SubmitButton className="btn-secondary">Save</SubmitButton>
            </form>
            <RemoveItem table="expenses" id={expense.id} name={expense.label} />
          </li>
        ))}
      </ul>
      <form action={addExpense.bind(null, event.id)} className="mt-3 flex flex-wrap gap-2">
        <input className="input min-w-40 flex-1" name="label" aria-label="Cost" placeholder="Cost, e.g. catering" maxLength={200} required />
        <input
          className="input w-36"
          type="number"
          name="planned"
          min="0"
          max="9999999999"
          step="0.01"
          aria-label="Planned amount"
          placeholder="Planned"
          required
        />
        <SubmitButton className="btn-secondary">Add cost</SubmitButton>
      </form>
    </FoldSection>
  );
}
