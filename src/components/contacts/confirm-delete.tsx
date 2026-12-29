"use client";

import type { ReactElement } from "react";
import { SubmitButton } from "../submit-button";

interface ConfirmDeleteProps {
  readonly action: () => Promise<void>;
  readonly question: string;
  readonly label: string;
}

export function ConfirmDelete({ action, question, label }: ConfirmDeleteProps): ReactElement {
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(question)) event.preventDefault();
      }}
    >
      <SubmitButton className="btn-link" aria-label={label}>
        Remove
      </SubmitButton>
    </form>
  );
}
