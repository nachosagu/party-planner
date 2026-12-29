import type { ReactElement } from "react";
import { setEventStep } from "@/app/events/actions";
import type { EventItemRow } from "@/lib/database.types";
import { PartyPlan } from "../plan/party-plan";
import { StepButton } from "./step-button";

interface IdeasStepProps {
  readonly eventId: string;
  readonly items: ReadonlyArray<EventItemRow>;
}

export function IdeasStep({ eventId, items }: IdeasStepProps): ReactElement {
  return (
    <>
      <PartyPlan eventId={eventId} items={items} />
      {items.length > 0 && (
        <div className="border-t border-line pt-6">
          <p className="mb-3 text-muted">Added everything you’d like? Next, see what fits your budget.</p>
          <StepButton goToStep={setEventStep.bind(null, eventId, "deciding")} className="btn-secondary w-full sm:w-auto">
            Decide what to keep
          </StepButton>
        </div>
      )}
    </>
  );
}
