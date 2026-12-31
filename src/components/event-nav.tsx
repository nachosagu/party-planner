"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactElement } from "react";
import { useMessages } from "@/i18n/client";

interface EventNavProps {
  readonly eventId: string;
}

/** Outlines drawn on a 24 by 24 grid. */
const ICONS = {
  summary: "M4 11 12 4l8 7v9h-5v-6H9v6H4z",
  ideas: "M9 18h6M10 21h4M8.5 15a6 6 0 1 1 7 0v3h-7z",
  guests: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6M18 14.5a6.5 6.5 0 0 1 3.5 5.5",
} as const;

/** Links to the pages of a party. Names go under the icons on narrow screens, and beside them on wide ones. */
export function EventNav({ eventId }: EventNavProps): ReactElement {
  const { party, guests } = useMessages();
  const segment = useSelectedLayoutSegment();
  const isIdeas = segment === "ideas" || segment === "add";
  const pages = [
    { href: `/events/${eventId}`, label: party.nav.summary, icon: ICONS.summary, isCurrent: segment === null },
    { href: `/events/${eventId}/ideas`, label: party.nav.ideas, icon: ICONS.ideas, isCurrent: isIdeas },
    { href: `/events/${eventId}/guests`, label: guests.title, icon: ICONS.guests, isCurrent: segment === "guests" },
  ];
  return (
    <nav aria-label={party.nav.label} className="sticky top-0 px-1 py-4 md:px-3 md:py-8">
      <ul className="grid gap-2">
        {pages.map(({ href, label, icon, isCurrent }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={isCurrent ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border text-xs md:min-h-11 md:flex-row md:justify-start md:gap-3 md:px-3 md:text-base ${
                isCurrent ? "border-accent font-semibold text-accent" : "border-transparent text-muted hover:border-line"
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-5 shrink-0 fill-none stroke-current stroke-2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={icon} />
              </svg>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
