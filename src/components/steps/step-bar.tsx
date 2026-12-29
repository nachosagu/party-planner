import type { ReactElement } from "react";
import { setEventStep } from "@/app/events/actions";
import type { PartyStep } from "@/lib/database.types";
import { StepButton } from "./step-button";

interface StepBarProps {
  readonly eventId: string;
  readonly current: PartyStep;
}

const STEPS: ReadonlyArray<{ readonly id: PartyStep; readonly label: string }> = [
  { id: "ideas", label: "Ideas" },
  { id: "deciding", label: "Decide" },
  { id: "planning", label: "Plan" },
];

export function StepBar({ eventId, current }: StepBarProps): ReactElement {
  return (
    <nav aria-label="Steps">
      <ol className="grid grid-cols-3 gap-2">
        {STEPS.map(({ id, label }, i) => (
          <li key={id}>
            <StepButton
              goToStep={setEventStep.bind(null, eventId, id)}
              aria-current={id === current ? "step" : undefined}
              className={`min-h-11 w-full cursor-pointer border-b-4 px-1 text-left text-sm ${
                id === current ? "border-accent font-semibold" : "border-line text-muted"
              }`}
            >
              {i + 1} {label}
            </StepButton>
          </li>
        ))}
      </ol>
    </nav>
  );
}
