import type { EventRow } from "@/lib/database.types";
import { CURRENCIES } from "@/lib/format";
import { SubmitButton } from "./submit-button";

export function EventForm({
  action,
  event,
}: {
  action: (formData: FormData) => Promise<void>;
  event?: EventRow;
}) {
  return (
    <form action={action} className="grid gap-4">
      <label className="field">
        Party name
        <input className="input" name="title" defaultValue={event?.title} maxLength={120} required />
      </label>
      <label className="field">
        Date and time
        <input
          className="input"
          type="datetime-local"
          name="starts_at"
          defaultValue={event?.starts_at.slice(0, 16)}
          required
        />
      </label>
      <label className="field">
        Place
        <input className="input" name="location" defaultValue={event?.location} maxLength={300} />
      </label>
      <label className="field">
        Details for guests
        <textarea className="input" name="description" rows={4} defaultValue={event?.description} maxLength={2000} />
      </label>
      <div className="grid grid-cols-2 gap-4">
        <label className="field">
          Budget
          <input
            className="input"
            type="number"
            name="budget"
            min="0"
            max="9999999999"
            step="0.01"
            defaultValue={event?.budget ?? 0}
          />
        </label>
        <label className="field">
          Currency
          <select className="input" name="currency" defaultValue={event?.currency ?? "USD"}>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <SubmitButton className="btn justify-self-start">{event ? "Save changes" : "Create party"}</SubmitButton>
    </form>
  );
}
