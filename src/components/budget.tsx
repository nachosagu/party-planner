import type { ReactElement } from "react";
import { addExpense, setExpenseActual } from "@/app/events/actions";
import type { EventItemRow, EventRow, ExpenseRow } from "@/lib/database.types";
import { getLanguage, getMessages } from "@/i18n/server";
import { formatMoney } from "@/lib/format";
import { partyCost } from "@/utils/party-cost";
import type { Payment } from "@/utils/payments";
import { FoldSection } from "./fold-section";
import { LostPayments } from "./payments/lost-payments";
import { RemoveItem } from "./remove-item";
import { SubmitButton } from "./submit-button";

interface BudgetProps {
  readonly event: EventRow;
  readonly items: ReadonlyArray<EventItemRow>;
  readonly expenses: ReadonlyArray<ExpenseRow>;
  readonly payments: ReadonlyArray<Payment>;
}

export async function Budget({ event, items, expenses, payments }: BudgetProps): Promise<ReactElement> {
  const [language, { party }] = await Promise.all([getLanguage(), getMessages()]);
  const t = party.budget;
  const money = (n: number): string => formatMoney(n, event.currency, language);
  const { planned, spent, left } = partyCost(event, items, expenses, payments);
  const isEmpty = event.budget === 0 && planned === 0 && expenses.length === 0 && payments.length === 0;
  return (
    <FoldSection heading={t.title} summary={isEmpty ? t.notSet : money(event.budget)} isEmpty={isEmpty}>
      <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          [t.title, money(event.budget)],
          [t.planned, money(planned)],
          [t.spent, money(spent)],
          [left < 0 ? t.over : t.left, money(Math.abs(left))],
        ].map(([label, value], i) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className={`text-lg font-semibold tabular-nums ${i === 3 && left < 0 ? "text-danger" : ""}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <LostPayments currency={event.currency} items={items} payments={payments} />
      <ul className="mt-4 divide-y divide-line">
        {expenses.map((expense) => (
          <li key={expense.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-40 flex-1">
              <p className="font-medium break-words">{expense.label}</p>
              <p className="text-sm text-muted">{t.plannedAmount(money(expense.planned))}</p>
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
                placeholder={t.actual}
                aria-label={t.actualOf(expense.label)}
              />
              <SubmitButton className="btn-secondary">{t.save}</SubmitButton>
            </form>
            <RemoveItem table="expenses" id={expense.id} name={expense.label} />
          </li>
        ))}
      </ul>
      <form action={addExpense.bind(null, event.id)} className="mt-3 flex flex-wrap gap-2">
        <input className="input min-w-40 flex-1" name="label" aria-label={t.cost} placeholder={t.costHint} maxLength={200} required />
        <input
          className="input w-36"
          type="number"
          name="planned"
          min="0"
          max="9999999999"
          step="0.01"
          aria-label={t.plannedLabel}
          placeholder={t.planned}
          required
        />
        <SubmitButton className="btn-secondary">{t.add}</SubmitButton>
      </form>
    </FoldSection>
  );
}
