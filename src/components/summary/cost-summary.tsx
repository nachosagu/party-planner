import Link from "next/link";
import type { ReactElement } from "react";
import { getMessages } from "@/i18n/server";
import type { EventRow } from "@/lib/database.types";
import { formatMoney } from "@/lib/format";
import type { PartyCost } from "@/utils/party-cost";

interface CostSummaryProps {
  readonly event: Pick<EventRow, "id" | "budget" | "currency">;
  readonly cost: Pick<PartyCost, "total" | "left" | "unpriced">;
}

/** What the party costs with the prices known so far, against its budget. */
export async function CostSummary({ event, cost }: CostSummaryProps): Promise<ReactElement> {
  const { summary: t, decide } = (await getMessages()).party;
  const { total, left, unpriced } = cost;
  const money = (amount: number): string => formatMoney(amount, event.currency);
  return (
    <section aria-labelledby="cost-heading" className="card grid min-w-0 content-start gap-2">
      <h2 id="cost-heading" className="text-xl font-semibold">
        {t.cost}
      </h2>
      <p className="text-2xl font-bold break-words tabular-nums">{money(total)}</p>
      {event.budget > 0 ? (
        <>
          <p className="text-muted tabular-nums">{t.ofBudget(money(event.budget))}</p>
          <p className={`font-semibold tabular-nums ${left < 0 ? "text-danger" : ""}`}>
            {left < 0 ? decide.over(money(-left)) : decide.left(money(left))}
          </p>
        </>
      ) : (
        <p className="text-muted">{t.noBudget}</p>
      )}
      {unpriced > 0 && <p className="text-muted">{decide.unpriced(unpriced)}</p>}
      <Link href={`/events/${event.id}/ideas`} className="inline-flex min-h-11 items-center justify-self-start underline">
        {t.seeIdeas}
      </Link>
    </section>
  );
}
