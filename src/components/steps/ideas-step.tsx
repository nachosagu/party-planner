import type { ReactElement } from "react";
import { setEventStep } from "@/app/events/actions";
import { getMessages } from "@/i18n/server";
import type { EventItemRow } from "@/lib/database.types";
import type { VendorType } from "@/lib/vendor-types";
import { PartyPlan } from "../plan/party-plan";
import { StepButton } from "./step-button";

interface IdeasStepProps {
  readonly eventId: string;
  readonly items: ReadonlyArray<EventItemRow>;
  readonly types: ReadonlyArray<VendorType>;
}

export async function IdeasStep({ eventId, items, types }: IdeasStepProps): Promise<ReactElement> {
  const { plan } = (await getMessages()).party;
  return (
    <>
      <PartyPlan eventId={eventId} items={items} types={types} />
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
