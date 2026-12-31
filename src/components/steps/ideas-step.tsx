import type { ReactElement } from "react";
import { setEventStep } from "@/app/events/actions";
import { getMessages } from "@/i18n/server";
import type { EventRow, ItemProposal, PlannedItem } from "@/lib/database.types";
import type { VendorType } from "@/lib/vendor-types";
import { guestsOf } from "@/utils/guest-count";
import type { Payment } from "@/utils/payments";
import { GuestCount } from "../guest-count";
import { PartyPlan } from "../plan/party-plan";
import { StepButton } from "./step-button";

interface IdeasStepProps {
  readonly event: EventRow;
  readonly items: ReadonlyArray<PlannedItem>;
  readonly types: ReadonlyArray<VendorType>;
  readonly proposals: ReadonlyArray<ItemProposal>;
  readonly payments: ReadonlyArray<Payment>;
}

export async function IdeasStep(props: IdeasStepProps): Promise<ReactElement> {
  const { event, items, types, proposals, payments } = props;
  const { plan } = (await getMessages()).party;
  return (
    <>
      {items.length > 0 && <GuestCount eventId={event.id} guests={guestsOf(event)} />}
      <PartyPlan
        event={event}
        items={items}
        types={types}
        proposals={proposals}
        paidItemIds={new Set(payments.map((payment) => payment.item_id))}
      />
      {items.length > 0 && (
        <div className="border-t border-line pt-6">
          <p className="mb-3 text-muted">{plan.next}</p>
          <StepButton goToStep={setEventStep.bind(null, event.id, "deciding")} className="btn-secondary w-full sm:w-auto">
            {plan.decide}
          </StepButton>
        </div>
      )}
    </>
  );
}
