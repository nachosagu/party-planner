"use client";

import { useEffect, useRef, type ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import { nextHalfHour } from "@/utils/next-half-hour";

interface StartsAtInputProps {
  /** The saved date of an existing party. New parties start at the next half hour. */
  readonly savedValue?: string | undefined;
}

export function StartsAtInput({ savedValue }: StartsAtInputProps): ReactElement {
  const { form } = useMessages().party;
  const input = useRef<HTMLInputElement>(null);

  // Runs in the browser because the page is prerendered, without the user's clock or time zone. It runs
  // again when Next.js shows a visited page. Changing the default never replaces a date the user chose.
  useEffect(() => {
    if (savedValue === undefined && input.current) input.current.defaultValue = nextHalfHour(new Date());
  }, [savedValue]);

  return (
    <label className="field">
      {form.startsAt}
      <input
        ref={input}
        className="input"
        type="datetime-local"
        name="starts_at"
        defaultValue={savedValue}
        required
      />
    </label>
  );
}
