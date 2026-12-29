import type { ReactElement, ReactNode } from "react";
import { setItemKept, setItemPrice } from "@/app/events/actions";
import type { EventItemRow } from "@/lib/database.types";
import { AutoCheckbox, AutoPrice } from "../auto-submit";

interface PriceRowProps {
  readonly name: string;
  readonly price: number | null;
  readonly savePrice: (form: FormData) => Promise<void>;
  readonly children: ReactNode;
}

/** Something the party needs, with its estimated price. */
export function PriceRow({ name, price, savePrice, children }: PriceRowProps): ReactElement {
  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0 flex-1">{children}</div>
      <form action={savePrice}>
        <AutoPrice
          className="input w-28 text-right"
          name="price"
          savedValue={price}
          placeholder="Price"
          aria-label={`Price of ${name}`}
        />
      </form>
    </li>
  );
}

export function DecideItem({ item }: { readonly item: EventItemRow }): ReactElement {
  return (
    <PriceRow name={item.name} price={item.price} savePrice={setItemPrice.bind(null, item.id)}>
      <form action={setItemKept.bind(null, item.id)}>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <AutoCheckbox
            key={String(item.kept)}
            name="kept"
            defaultChecked={item.kept}
            aria-label={`Keep ${item.name}`}
            className="size-5 shrink-0 accent-accent"
          />
          <span className={`min-w-0 break-words ${item.kept ? "" : "text-muted line-through"}`}>{item.name}</span>
        </label>
      </form>
    </PriceRow>
  );
}
