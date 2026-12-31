"use client";

import type { ReactElement } from "react";
import { useSetExpectedGuests } from "@/hooks/use-set-expected-guests";
import { useMessages } from "@/i18n/client";
import { adultsOf, type PartyGuests } from "@/utils/guest-count";
import { AutoPrice } from "./auto-submit";

interface GuestCountProps {
  readonly eventId: string;
  readonly guests: PartyGuests;
}

/** How many adults and kids are expected. It doesn't use a form action, because React would clear what is being typed. */
export function GuestCount({ eventId, guests }: GuestCountProps): ReactElement {
  const { decide: t } = useMessages().party;
  const { mutate, isError } = useSetExpectedGuests(eventId);
  const fields = [
    // Zero is shown as blank, so a field never changes while the other one is saved.
    { name: "adults", label: t.adults, saved: adultsOf(guests) || null },
    { name: "kids", label: t.kids, saved: guests.expected_kids || null },
  ];
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        mutate(new FormData(event.currentTarget));
      }}
    >
      <fieldset className="grid max-w-sm grid-cols-2 gap-3">
        <legend className="mb-1.5 text-sm font-medium">{t.people}</legend>
        {fields.map(({ name, label, saved }) => (
          <label key={name} className="field min-w-0">
            {label}
            <AutoPrice
              className="input w-full"
              name={name}
              savedValue={saved}
              placeholder="0"
              inputMode="numeric"
              max="100000"
              step="1"
            />
          </label>
        ))}
      </fieldset>
      {isError && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {t.peopleNotSaved}
        </p>
      )}
    </form>
  );
}
