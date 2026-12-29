"use client";

import { useMessages } from "@/i18n/client";
import type { EventRow } from "@/lib/database.types";
import { CURRENCIES } from "@/lib/format";
import { PlaceInput } from "./place-input";
import { StartsAtInput } from "./starts-at-input";
import { SubmitButton } from "./submit-button";

export function EventForm({
  action,
  event,
}: {
  action: (formData: FormData) => Promise<void>;
  event?: EventRow;
}) {
  const { form } = useMessages().party;
  return (
    <form action={action} className="grid gap-4">
      <label className="field">
        {form.name}
        <input className="input" name="title" defaultValue={event?.title} maxLength={120} required />
      </label>
      <StartsAtInput savedValue={event?.starts_at.slice(0, 16)} />
      {event && (
        <>
          {/* The place can also be set outside this form, so start over when the saved one changes. */}
          <PlaceInput
            key={`${event.location}|${event.location_place_id}`}
            defaultValue={event.location}
            defaultPlaceId={event.location_place_id}
          />
          <label className="field">
            {form.details}
            <textarea className="input" name="description" rows={4} defaultValue={event.description} maxLength={2000} />
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label className="field">
              {form.budget}
              <input
                className="input"
                type="number"
                name="budget"
                min="0"
                max="9999999999"
                step="0.01"
                defaultValue={event.budget}
              />
            </label>
            <label className="field">
              {form.currency}
              <select className="input" name="currency" key={event.currency} defaultValue={event.currency}>
                {CURRENCIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
        </>
      )}
      <SubmitButton className="btn justify-self-start">{event ? form.save : form.create}</SubmitButton>
    </form>
  );
}
