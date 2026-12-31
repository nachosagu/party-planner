"use client";

import type { FormEvent } from "react";
import { useSetPlace } from "@/hooks/use-set-place";
import { useMessages } from "@/i18n/client";
import type { EventRow } from "@/lib/database.types";
import { CURRENCIES } from "@/lib/format";
import { PlaceInput } from "./place-input";
import { StartsAtInput } from "./starts-at-input";
import { SubmitButton } from "./submit-button";

export function EventForm({
  action,
  event,
  placeWarning,
}: {
  action: (formData: FormData) => Promise<void>;
  event?: EventRow;
  /** Asked before changing the place, when something would be lost with it. */
  placeWarning?: string | undefined;
}) {
  const { form } = useMessages().party;
  const { mutateAsync: save } = useSetPlace(action);

  function confirmPlace(submit: FormEvent<HTMLFormElement>): void {
    if (!event || !placeWarning) return;
    const place = new FormData(submit.currentTarget);
    const isSame = place.get("location") === event.location && place.get("location_place_id") === event.location_place_id;
    if (!isSame && !window.confirm(placeWarning)) submit.preventDefault();
  }

  return (
    // Creating a party leaves the page, so only saving one has something to refresh.
    <form action={event ? (form) => save(form) : action} onSubmit={confirmPlace} className="grid gap-4">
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
