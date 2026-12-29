import type { ReactElement } from "react";
import { getLanguage, getMessages } from "@/i18n/server";
import type { EventItemRow } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";
import { itemLabel } from "@/utils/item-label";
import { paymentCost, type Payment } from "@/utils/payments";

interface LostPaymentsProps {
  readonly currency: string;
  readonly items: ReadonlyArray<EventItemRow>;
  readonly payments: ReadonlyArray<Payment>;
}

/** Money that was spent for nothing, also on ideas that are no longer in the plan. */
export async function LostPayments({ currency, items, payments }: LostPaymentsProps): Promise<ReactElement | null> {
  const [language, t] = await Promise.all([getLanguage(), getMessages()]);
  const lost = items.flatMap((item) =>
    payments
      .filter((payment) => payment.item_id === item.id && payment.status === "lost")
      .map((payment) => ({ payment, label: itemLabel(item, t) })),
  );
  if (lost.length === 0) return null;
  return (
    <section aria-labelledby="lost-heading" className="mt-4">
      <h3 id="lost-heading" className="font-semibold">
        {t.payments.lostTitle}
      </h3>
      <ul className="divide-y divide-line">
        {lost.map(({ payment, label }) => (
          <li key={payment.id} className="flex justify-between gap-3 py-2">
            <span className="min-w-0 break-words">{label}</span>
            <span className="tabular-nums">{formatMoney(paymentCost(payment), currency, language)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
