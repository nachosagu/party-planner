import type { ReactElement } from "react";
import { setEventStep } from "@/app/events/actions";
import { getMessages } from "@/i18n/server";
import type { ItemProposal, PlannedItem } from "@/lib/database.types";
import type { VendorType } from "@/lib/vendor-types";
import type { Payment } from "@/utils/payments";
import { PartyPlan } from "../plan/party-plan";
import { StepButton } from "./step-button";

interface IdeasStepProps {
  readonly eventId: string;
  readonly currency: string;
  readonly items: ReadonlyArray<PlannedItem>;
  readonly types: ReadonlyArray<VendorType>;
  readonly proposals: ReadonlyArray<ItemProposal>;
  readonly payments: ReadonlyArray<Payment>;
}

export async function IdeasStep(props: IdeasStepProps): Promise<ReactElement> {
  const { eventId, currency, items, types, proposals, payments } = props;
  const { plan } = (await getMessages()).party;
  return (
    <>
      <PartyPlan
        eventId={eventId}
        currency={currency}
        items={items}
        types={types}
        proposals={proposals}
        paidItemIds={new Set(payments.map((payment) => payment.item_id))}
      />
      {items.length > 0 && (
        <div className="border-t border-line pt-6">
          <p className="mb-3 text-muted">{plan.next}</p>
          <StepButton goToStep={setEventStep.bind(null, eventId, "deciding")} className="btn-secondary w-full sm:w-auto">
            {plan.decide}
          </StepButton>
        </div>
      )}
    </>
  );
}
