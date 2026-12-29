import type { ReactElement, ReactNode } from "react";
import { setItemPrice } from "@/app/events/actions";
import { getMessages } from "@/i18n/server";
import type { EventItemRow, EventRow } from "@/lib/database.types";
import { itemLabel } from "@/utils/item-label";
import { paidTowardsPrice, type Payment } from "@/utils/payments";
import { itemCost } from "@/utils/pricing";
import { calculatedCost, CostNote } from "./cost-note";
import { AutoPrice } from "../auto-submit";
import { ItemPayments } from "../payments/item-payments";
import { KeepItem } from "../payments/keep-item";

interface PriceRowProps {
  readonly name: string;
  /** Typed by the planners. */
  readonly price: number | null;
  /** Used while nothing is typed. */
  readonly calculated?: number | null;
  readonly savePrice: (form: FormData) => Promise<void>;
  readonly children: ReactNode;
  /** Shown below, using the full width. */
  readonly footer?: ReactNode;
}

/** Something the party needs, with its estimated price. */
export async function PriceRow(props: PriceRowProps): Promise<ReactElement> {
  const { name, price, calculated = null, savePrice, children, footer } = props;
  const { decide } = (await getMessages()).party;
  return (
    <li className="py-2">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">{children}</div>
        <form action={savePrice}>
          <AutoPrice
            className="input w-28 text-right"
            name="price"
            savedValue={price}
            placeholder={calculated === null ? decide.price : String(calculated)}
            aria-label={decide.priceOf(name)}
          />
        </form>
      </div>
      {footer}
    </li>
  );
}

interface DecideItemProps {
  readonly item: EventItemRow;
  readonly event: EventRow;
  readonly payments: ReadonlyArray<Payment>;
  readonly knownLabels: ReadonlyArray<string>;
}

export async function DecideItem({ item, event, payments, knownLabels }: DecideItemProps): Promise<ReactElement> {
  const t = await getMessages();
  const label = itemLabel(item, t);
  const cost = calculatedCost(item, event);
  const expected = itemCost(item, event);
  const price = item.kept && expected.status === "known" ? expected.amount : null;
  return (
    <PriceRow
      name={label}
      price={item.price}
      calculated={cost.status === "known" ? cost.amount : null}
      savePrice={setItemPrice.bind(null, item.id)}
      footer={
        (item.kept || payments.length > 0) && (
          <ItemPayments
            item={{ id: item.id, eventId: event.id, label, price }}
            currency={event.currency}
            payments={payments}
            knownLabels={knownLabels}
          />
        )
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
