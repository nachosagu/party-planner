"use client";

import type { ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import { SubmitButton } from "../submit-button";

interface ConfirmDeleteProps {
  readonly action: () => Promise<void>;
  readonly question: string;
  readonly label: string;
}

export function ConfirmDelete({ action, question, label }: ConfirmDeleteProps): ReactElement {
  const { common } = useMessages();
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(question)) event.preventDefault();
      }}
    >
      <SubmitButton className="btn-link" aria-label={label}>
        {common.remove}
      </SubmitButton>
    </form>
  );
}
