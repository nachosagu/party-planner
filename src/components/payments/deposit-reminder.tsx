import type { ReactElement } from "react";
import { getLanguage, getMessages } from "@/i18n/server";
import type { EventItemRow } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";
import { itemLabel } from "@/utils/item-label";
import { heldDeposit, sumMoney, type Payment } from "@/utils/payments";
import { DepositForm } from "./deposit-form";

interface DepositReminderProps {
  readonly currency: string;
  readonly items: ReadonlyArray<EventItemRow>;
  readonly payments: ReadonlyArray<Payment>;
  readonly isOver: boolean;
}

/** Security deposits that didn't come back yet. After the party it asks to claim them. */
export async function DepositReminder(props: DepositReminderProps): Promise<ReactElement | null> {
  const { currency, items, payments, isOver } = props;
  const [language, t] = await Promise.all([getLanguage(), getMessages()]);
  const { deposit } = t.payments;
  const held = items.flatMap((item) =>
    payments
      .filter((payment) => payment.item_id === item.id && heldDeposit(payment) > 0)
      .map((payment) => ({ payment, label: itemLabel(item, t), contact: item.vendor_contact })),
  );
  if (held.length === 0) return null;
  const money = (amount: number): string => formatMoney(amount, currency, language);
  return (
    <section aria-labelledby="deposits-heading" className={`card ${isOver ? "border-2 border-accent" : ""}`}>
      <h2 id="deposits-heading" className="text-xl font-semibold">
        {deposit.title}
      </h2>
      <p className={`mt-1 ${isOver ? "font-medium" : "text-muted"}`}>{isOver ? deposit.over : deposit.before}</p>
      <ul className="mt-2 divide-y divide-line">
        {held.map(({ payment, label, contact }) => (
          <li key={payment.id} className="py-2">
            <p className="font-medium break-words">
              {label} · <span className="tabular-nums">{money(payment.deposit)}</span>
            </p>
            {contact && <p className="text-sm break-words text-muted">{contact}</p>}
            {isOver && <DepositForm paymentId={payment.id} deposit={payment.deposit} />}
          </li>
        ))}
      </ul>
      <p className="mt-2 font-semibold tabular-nums">{deposit.total(money(sumMoney(held.map(({ payment }) => heldDeposit(payment)))))}</p>
    </section>
  );
}
