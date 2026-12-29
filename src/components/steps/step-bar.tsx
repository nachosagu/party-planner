import type { ReactElement } from "react";
import { setEventStep } from "@/app/events/actions";
import { getMessages } from "@/i18n/server";
import type { PartyStep } from "@/lib/database.types";
import { StepButton } from "./step-button";

interface StepBarProps {
  readonly eventId: string;
  readonly current: PartyStep;
}

const STEPS: ReadonlyArray<PartyStep> = ["ideas", "deciding", "planning"];

export async function StepBar({ eventId, current }: StepBarProps): Promise<ReactElement> {
  const { steps } = (await getMessages()).party;
  return (
    <nav aria-label={steps.label}>
      <ol className="grid grid-cols-3 gap-2">
        {STEPS.map((id, i) => (
          <li key={id}>
            <StepButton
              goToStep={setEventStep.bind(null, eventId, id)}
              aria-current={id === current ? "step" : undefined}
              className={`min-h-11 w-full cursor-pointer border-b-4 px-1 text-left text-sm ${
                id === current ? "border-accent font-semibold" : "border-line text-muted"
              }`}
            >
              {i + 1} {steps[id]}
            </StepButton>
          </li>
        ))}
      </ol>
    </nav>
  );
}
