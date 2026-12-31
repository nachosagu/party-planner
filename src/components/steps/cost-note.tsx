import Link from "next/link";
import type { ReactElement } from "react";
import { setItemQuantity } from "@/app/events/actions";
import { getMessages } from "@/i18n/server";
import type { EventRow, PlannedItem } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";
import { agreedPrice, missingPrices } from "@/utils/agreed-items";
import { estimatedCost, type ItemCost } from "@/utils/pricing";
import { AutoPrice } from "../auto-submit";
import { PriceText } from "../vendors/price-text";

interface CostNoteProps {
  readonly item: PlannedItem;
  readonly label: string;
  readonly event: EventRow;
  /** Without the price the planners may have typed, or the one of its items. */
  readonly cost: ItemCost;
}

export const calculatedCost = (item: PlannedItem, event: EventRow): ItemCost =>
  estimatedCost({ ...item, price: null }, event);

/** Where the cost of something comes from, or what is missing to know it. */
export async function CostNote({ item, label, event, cost }: CostNoteProps): Promise<ReactElement | null> {
  const { agreed, party, vendors } = await getMessages();
  const t = party.decide;
  const { pricing, pricing_currency, quantity } = item;
  const money = (amount: number): string => formatMoney(amount, event.currency);
  const itemsPrice = agreedPrice(item.agreed, event);
  if (itemsPrice !== null && missingPrices(item.agreed, event) === 0) {
    return <p className="pb-2 text-sm text-muted">{agreed.totalOf(item.agreed.length)}</p>;
  }
  const soFar = itemsPrice === null ? null : <p>{agreed.soFar(money(itemsPrice))}</p>;
  if (pricing === null || pricing_currency === null) {
    return soFar && <div className="pb-2 text-sm text-muted">{soFar}</div>;
  }

  const people = event.expected_guests ?? 0;
  const asked = <PriceText pricing={pricing} currency={pricing_currency} />;
  return (
    <div className="pb-2 text-sm text-muted">
      {soFar}
      {cost.status === "unknown" ? (
        <>
          {cost.reason === "out_of_range" ? t.outOfRange(people) : asked}
          {cost.reason === "no_guests" && (
            <Link href={`/events/${event.id}/guests`} className="flex min-h-11 items-center underline">
              {t.needsPeople}
            </Link>
          )}
          {cost.reason === "currency" && <p>{t.otherCurrency(event.currency)}</p>}
        </>
      ) : pricing.kind === "person" ? (
        t.perPerson(money(pricing.price), people, money(cost.amount))
      ) : pricing.kind === "range" ? (
        vendors.pricing.forParty(money(cost.amount), people)
      ) : (
        asked
      )}
      {pricing.kind === "item" && (
        <form action={setItemQuantity.bind(null, item.id)} className="mt-1">
          <label className="flex items-center gap-2">
            {t.quantity}
            <AutoPrice
              className="input w-20 text-right"
              name="quantity"
              savedValue={quantity}
              inputMode="numeric"
              min="1"
              max="9999"
              step="1"
              required
              aria-label={t.quantityOf(label)}
            />
          </label>
        </form>
      )}
    </div>
  );
}
