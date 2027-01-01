"use client";

import { useId, useState, type ReactElement, type ReactNode } from "react";
import { useMessages } from "@/i18n/client";

interface FoldableGroupProps {
  readonly name: string;
  /** Always in view, next to the button that shows the guests. */
  readonly header: ReactNode;
  /** A list item for each guest. */
  readonly children: ReactNode;
}

/** A group in the guest list. Its guests are hidden until the user asks for them. */
export function FoldableGroup({ name, header, children }: FoldableGroupProps): ReactElement {
  const id = useId();
  const t = useMessages().guests.grouping;
  const [isOpen, setIsOpen] = useState(false);
  return (
    <li className="py-3">
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg"
          aria-expanded={isOpen}
          aria-controls={id}
          aria-label={isOpen ? t.hideGuests(name) : t.showGuests(name)}
          onClick={() => setIsOpen(!isOpen)}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`size-5 transition-transform motion-reduce:transition-none ${isOpen ? "rotate-90" : ""}`}
          >
            <path d="m9 6 6 6-6 6" />
          </svg>
        </button>
        <div className="min-w-0 flex-1">{header}</div>
      </div>
      <ul id={id} hidden={!isOpen} className="mt-1 divide-y divide-line border-l-2 border-line pl-2">
        {children}
      </ul>
    </li>
  );
}
