"use client";

import { useState, type ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import { CopyLink } from "../copy-link";
import { SubmitButton } from "../submit-button";

interface RecommendButtonProps {
  /** Returns the path of the user's own link for this vendor. */
  readonly recommend: () => Promise<string>;
}

export function RecommendButton({ recommend }: RecommendButtonProps): ReactElement {
  const { page } = useMessages().vendors;
  const [path, setPath] = useState<string | null>(null);
  if (path === null) {
    return (
      <form action={async () => setPath(await recommend())}>
        <SubmitButton className="btn">{page.recommend}</SubmitButton>
      </form>
    );
  }
  return (
    <div className="card grid gap-3">
      <label className="field">
        {page.linkLabel}
        <input
          className="input w-full"
          readOnly
          value={window.location.origin + path}
          onFocus={(event) => event.currentTarget.select()}
        />
      </label>
      <p className="text-sm text-muted">{page.linkHint}</p>
      <div>
        <CopyLink path={path} label={page.copy} />
      </div>
    </div>
  );
}
