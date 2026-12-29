"use client";

import type { ComponentProps, ReactElement } from "react";
import { SubmitButton } from "../submit-button";

interface StepButtonProps extends ComponentProps<"button"> {
  readonly goToStep: () => Promise<void>;
}

/** Moves the party to another step and shows it from the top. */
export function StepButton({ goToStep, ...button }: StepButtonProps): ReactElement {
  return (
    <form
      action={async () => {
        await goToStep();
        window.scrollTo({ top: 0 });
      }}
    >
      <SubmitButton {...button} />
    </form>
  );
}
