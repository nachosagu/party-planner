import type { ReactElement } from "react";
import { setEventBudget, setEventStep, setExpectedGuests, setPlacePrice } from "@/app/events/actions";
import type { EventItemRow, EventRow, ExpenseRow } from "@/lib/database.types";
import { getLanguage, getMessages } from "@/i18n/server";
import { CURRENCIES, formatMoney } from "@/lib/format";
import type { VendorType } from "@/lib/vendor-types";
import { groupByType } from "@/utils/group-by-type";
import { partyCost } from "@/utils/party-cost";
import { usedLabels, type Payment } from "@/utils/payments";
import { AutoPrice, AutoSelect } from "../auto-submit";
import { DecideItem, PriceRow } from "./decide-item";
import { StepButton } from "./step-button";

interface DecideStepProps {
  readonly event: EventRow;
  readonly items: ReadonlyArray<EventItemRow>;
  readonly types: ReadonlyArray<VendorType>;
  readonly expenses: ReadonlyArray<ExpenseRow>;
  readonly payments: ReadonlyArray<Payment>;
}

export async function DecideStep(props: DecideStepProps): Promise<ReactElement> {
  const { event, items, types, expenses, payments } = props;
  const [language, { party }] = await Promise.all([getLanguage(), getMessages()]);
  const t = party.decide;
  const { total, left, other, unpriced } = partyCost(event, items, expenses, payments);
  const knownLabels = usedLabels(payments);
  const money = (amount: number): string => formatMoney(amount, event.currency, language);
  return (
    <section aria-labelledby="decide-heading">
      <h2 id="decide-heading" className="text-2xl font-semibold">
        {t.title}
      </h2>
      <p className="mt-1 text-muted">{t.intro}</p>

      <form action={setEventBudget.bind(null, event.id)} className="mt-6 grid max-w-sm grid-cols-[1fr_auto] gap-3">
        <label className="field">
          {t.budget}
          <AutoPrice className="input w-full" name="budget" savedValue={event.budget || null} placeholder={t.budgetHint} />
        </label>
        <label className="field">
          {party.form.currency}
          <AutoSelect key={event.currency} className="input" name="currency" defaultValue={event.currency}>
            {CURRENCIES.map((currency) => (
              <option key={currency}>{currency}</option>
            ))}
          </AutoSelect>
        </label>
      </form>
      <form action={setExpectedGuests.bind(null, event.id)} className="mt-4 max-w-sm">
        <label className="field">
          {t.people}
          <AutoPrice
            className="input w-full"
            name="expected_guests"
            savedValue={event.expected_guests}
            placeholder={t.peopleHint}
            inputMode="numeric"
            min="1"
            max="100000"
            step="1"
          />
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
        {groupByType(items, types).flatMap((group) =>
          group.items.map((item) => (
            <DecideItem
              key={item.id}
              item={item}
              event={event}
              payments={payments.filter((payment) => payment.item_id === item.id)}
              knownLabels={knownLabels}
            />
          )),
        )}
        {expenses.length > 0 && (
          <li className="flex justify-between gap-3 py-3">
            <span>{t.otherCosts}</span>
            <span className="tabular-nums">{money(other)}</span>
          </li>
        )}
      </ul>

      <div className="sticky bottom-0 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-background py-3">
        <div role="status" aria-label={t.total}>
          <p className="text-sm tabular-nums">{t.estimated(money(total))}</p>
          <p className={`text-lg font-semibold tabular-nums ${left < 0 ? "text-danger" : ""}`}>
            {left < 0 ? t.over(money(-left)) : t.left(money(left))}
          </p>
          {unpriced > 0 && <p className="text-sm text-muted">{t.unpriced(unpriced)}</p>}
        </div>
        <StepButton goToStep={setEventStep.bind(null, event.id, "planning")} className="btn">
          {t.start}
        </StepButton>
      </div>
    </section>
  );
}
