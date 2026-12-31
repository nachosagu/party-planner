import type { ReactElement, ReactNode } from "react";
import { setItemPrice } from "@/app/events/actions";
import { getMessages } from "@/i18n/server";
import type { EventRow, PlannedItem } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";
import { agreedPrice, missingPrices } from "@/utils/agreed-items";
import { guestsOf } from "@/utils/guest-count";
import { itemLabel } from "@/utils/item-label";
import { paidTowardsPrice, type Payment } from "@/utils/payments";
import { itemCost } from "@/utils/pricing";
import { calculatedCost, CostNote } from "./cost-note";
import { AgreedItems } from "../agreed/agreed-items";
import { AutoPrice } from "../auto-submit";
import { ItemPayments } from "../payments/item-payments";
import { KeepItem } from "../payments/keep-item";

interface PriceRowProps {
  readonly name: string;
  /** Typed by the planners. */
  readonly price: number | null;
  /** Used while nothing is typed. */
  readonly calculated?: number | null;
  /** The formatted total of its items, once all have a price. It can't be typed over. */
  readonly agreed?: string | undefined;
  readonly savePrice: (form: FormData) => Promise<void>;
  readonly children: ReactNode;
  /** Shown below, using the full width. */
  readonly footer?: ReactNode;
}

/** Something the party needs, with its estimated price. */
async function PriceRow(props: PriceRowProps): Promise<ReactElement> {
  const { name, price, calculated = null, agreed, savePrice, children, footer } = props;
  const { decide } = (await getMessages()).party;
  return (
    <li className="py-2">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">{children}</div>
        {agreed === undefined ? (
          <form action={savePrice}>
            <AutoPrice
              className="input w-28 text-right"
              name="price"
              savedValue={price}
              placeholder={calculated === null ? decide.price : String(calculated)}
              aria-label={decide.priceOf(name)}
            />
          </form>
        ) : (
          <output className="shrink-0 tabular-nums" aria-label={decide.priceOf(name)}>
            {agreed}
          </output>
        )}
      </div>
      {footer}
    </li>
  );
}

interface DecideItemProps {
  readonly item: PlannedItem;
  readonly event: EventRow;
  readonly payments: ReadonlyArray<Payment>;
  readonly knownLabels: ReadonlyArray<string>;
}

export async function DecideItem({ item, event, payments, knownLabels }: DecideItemProps): Promise<ReactElement> {
  const t = await getMessages();
  const label = itemLabel(item, t);
  const cost = calculatedCost(item, event);
  const agreed = missingPrices(item.agreed, event) === 0 ? agreedPrice(item.agreed, event) : null;
  const expected = itemCost(item, event);
  const price = item.kept && expected.status === "known" ? expected.amount : null;
  return (
    <PriceRow
      name={label}
      price={item.price}
      calculated={cost.status === "known" ? cost.amount : null}
      agreed={agreed === null ? undefined : formatMoney(agreed, event.currency)}
      savePrice={setItemPrice.bind(null, item.id)}
      footer={
        <>
          {item.kept && (
            <AgreedItems
              idea={{ id: item.id, eventId: event.id, label }}
              currency={event.currency}
              guests={guestsOf(event)}
              agreed={item.agreed}
            />
          )}
          {(item.kept || payments.length > 0) && (
            <ItemPayments
              item={{ id: item.id, eventId: event.id, label, price }}
              currency={event.currency}
              payments={payments}
              knownLabels={knownLabels}
            />
          )}
        </>
      }
    >
      <KeepItem
        id={item.id}
        label={label}
        kept={item.kept}
        paid={paidTowardsPrice(payments)}
        currency={event.currency}
      />
      <CostNote item={item} label={label} event={event} cost={cost} />
    </PriceRow>
  );
}
