import type { ReactElement } from "react";
import { setEventBudget, setEventStep, setPlacePrice } from "@/app/events/actions";
import type { EventItemRow, EventRow, ExpenseRow } from "@/lib/database.types";
import { CURRENCIES, formatMoney } from "@/lib/format";
import { ITEM_CATEGORIES } from "@/lib/item-ideas";
import { partyCost } from "@/utils/party-cost";
import { AutoPrice, AutoSelect } from "../auto-submit";
import { DecideItem, PriceRow } from "./decide-item";
import { StepButton } from "./step-button";

interface DecideStepProps {
  readonly event: EventRow;
  readonly items: ReadonlyArray<EventItemRow>;
  readonly expenses: ReadonlyArray<ExpenseRow>;
}

export function DecideStep({ event, items, expenses }: DecideStepProps): ReactElement {
  const { left, other, unpriced } = partyCost(event, items, expenses);
  const money = (amount: number): string => formatMoney(amount, event.currency);
  return (
    <section aria-labelledby="decide-heading">
      <h2 id="decide-heading" className="text-2xl font-semibold">
        What do you really want?
      </h2>
      <p className="mt-1 text-muted">Add rough prices and untick what you can live without.</p>

      <form action={setEventBudget.bind(null, event.id)} className="mt-6 grid max-w-sm grid-cols-[1fr_auto] gap-3">
        <label className="field">
          Your budget
          <AutoPrice className="input w-full" name="budget" savedValue={event.budget || null} placeholder="How much can you spend?" />
        </label>
        <label className="field">
          Currency
          <AutoSelect key={event.currency} className="input" name="currency" defaultValue={event.currency}>
            {CURRENCIES.map((currency) => (
              <option key={currency}>{currency}</option>
            ))}
          </AutoSelect>
        </label>
      </form>

      <ul className="mt-6 divide-y divide-line">
        {event.location && (
          <PriceRow name={event.location} price={event.place_price} savePrice={setPlacePrice.bind(null, event.id)}>
            <p className="break-words">
              <span aria-hidden="true">📍</span> {event.location}
            </p>
          </PriceRow>
        )}
        {ITEM_CATEGORIES.flatMap(({ id }) =>
          items.filter((item) => item.category === id).map((item) => <DecideItem key={item.id} item={item} />),
        )}
        {expenses.length > 0 && (
          <li className="flex justify-between gap-3 py-3">
            <span>Other costs</span>
            <span className="tabular-nums">{money(other)}</span>
          </li>
        )}
      </ul>

      <div className="sticky bottom-0 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-background py-3">
        <div role="status" aria-label="Total">
          <p className={`text-lg font-semibold tabular-nums ${left < 0 ? "text-danger" : ""}`}>
            {money(Math.abs(left))} {left < 0 ? "over budget" : "left"}
          </p>
          {unpriced > 0 && <p className="text-sm text-muted">{unpriced} without a price</p>}
        </div>
        <StepButton goToStep={setEventStep.bind(null, event.id, "planning")} className="btn">
          Start planning
        </StepButton>
      </div>
    </section>
  );
}
