import type { ReactElement, ReactNode } from "react";
import { setItemKept, setItemPrice } from "@/app/events/actions";
import { getMessages } from "@/i18n/server";
import type { EventItemRow, EventRow } from "@/lib/database.types";
import { itemLabel } from "@/utils/item-label";
import { calculatedCost, CostNote } from "./cost-note";
import { AutoCheckbox, AutoPrice } from "../auto-submit";

interface PriceRowProps {
  readonly name: string;
  /** Typed by the planners. */
  readonly price: number | null;
  /** Used while nothing is typed. */
  readonly calculated?: number | null;
  readonly savePrice: (form: FormData) => Promise<void>;
  readonly children: ReactNode;
}

/** Something the party needs, with its estimated price. */
export async function PriceRow({ name, price, calculated = null, savePrice, children }: PriceRowProps): Promise<ReactElement> {
  const { decide } = (await getMessages()).party;
  return (
    <li className="flex items-center justify-between gap-3 py-2">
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
    </li>
  );
}

interface DecideItemProps {
  readonly item: EventItemRow;
  readonly event: EventRow;
}

export async function DecideItem({ item, event }: DecideItemProps): Promise<ReactElement> {
  const t = await getMessages();
  const label = itemLabel(item, t);
  const cost = calculatedCost(item, event);
  return (
    <PriceRow
      name={label}
      price={item.price}
      calculated={cost.status === "known" ? cost.amount : null}
      savePrice={setItemPrice.bind(null, item.id)}
    >
      <form action={setItemKept.bind(null, item.id)}>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <AutoCheckbox
            key={String(item.kept)}
            name="kept"
            defaultChecked={item.kept}
            aria-label={t.party.decide.keep(label)}
            className="size-5 shrink-0 accent-accent"
          />
          <span className={`min-w-0 break-words ${item.kept ? "" : "text-muted line-through"}`}>{label}</span>
        </label>
      </form>
      <CostNote item={item} label={label} event={event} cost={cost} />
    </PriceRow>
  );
}
