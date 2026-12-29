"use client";

import type { ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import { SubmitButton } from "../submit-button";

interface ConfirmDeleteProps {
  readonly action: () => Promise<void>;
  readonly question: string;
  /** Read by screen readers, so it says what is removed. */
  readonly label: string;
  /** The visible text, "Remove" by default. */
  readonly text?: string;
}

export function ConfirmDelete({ action, question, label, text }: ConfirmDeleteProps): ReactElement {
  const { common } = useMessages();
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(question)) event.preventDefault();
      }}
    >
      <SubmitButton className="btn-link" aria-label={label}>
        {text ?? common.remove}
      </SubmitButton>
    </form>
  );
}
