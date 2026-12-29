"use client";

import type { ReactElement } from "react";
import { setItemKept } from "@/app/events/actions";
import { useLanguage, useMessages } from "@/i18n/client";
import { formatMoney } from "@/lib/format";
import { AutoCheckbox } from "../auto-submit";

interface KeepItemProps {
  readonly id: string;
  readonly label: string;
  readonly kept: boolean;
  /** Lost if the idea is cancelled, so it asks first. */
  readonly paid: number;
  readonly currency: string;
}

export function KeepItem({ id, label, kept, paid, currency }: KeepItemProps): ReactElement {
  const language = useLanguage();
  const { party, payments } = useMessages();
  return (
    <form action={setItemKept.bind(null, id)}>
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <AutoCheckbox
          key={String(kept)}
          name="kept"
          defaultChecked={kept}
          aria-label={party.decide.keep(label)}
          className="size-5 shrink-0 accent-accent"
          onClick={(event) => {
            const isCancelling = !event.currentTarget.checked && paid > 0;
            const question = payments.confirmCancel(label, formatMoney(paid, currency, language));
            if (isCancelling && !window.confirm(question)) event.preventDefault();
          }}
        />
        <span className={`min-w-0 break-words ${kept ? "" : "text-muted line-through"}`}>{label}</span>
      </label>
    </form>
  );
}
