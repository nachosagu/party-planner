"use client";

import { useActionState, type ReactElement } from "react";
import { joinEvent } from "@/app/join/[token]/actions";
import { SubmitButton } from "@/components/submit-button";
import { useMessages } from "@/i18n/client";

interface JoinFormProps {
  readonly token: string;
  /** The name of their Google account, if they signed in with one. */
  readonly suggestedName: string;
}

export function JoinForm({ token, suggestedName }: JoinFormProps): ReactElement {
  const { join } = useMessages().collaborators;
  const [failed, action] = useActionState(joinEvent.bind(null, token), false);
  return (
    <form action={action} className="mt-8 grid gap-5">
      <div className="grid gap-1.5">
        <label className="field">
          {join.yourName}
          <input
            className="input"
            name="name"
            autoComplete="name"
            maxLength={100}
            defaultValue={suggestedName}
            aria-describedby="name-hint"
            required
          />
        </label>
        <p id="name-hint" className="text-sm text-muted">
          {join.nameHint}
        </p>
      </div>
      {failed && (
        <p role="alert" className="text-danger">
          {join.failed}
        </p>
      )}
      <SubmitButton className="btn">{join.submit}</SubmitButton>
    </form>
  );
}
