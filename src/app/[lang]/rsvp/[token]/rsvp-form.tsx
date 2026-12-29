"use client";

import { useActionState } from "react";
import { submitRsvp } from "@/app/rsvp/[token]/actions";
import { useMessages } from "@/i18n/client";
import type { Invitation } from "@/lib/database.types";

const REPLIES = ["yes", "maybe", "no"] as const;

export function RsvpForm({ token, guest }: { token: string; guest: Invitation["guest"] }) {
  const { rsvp } = useMessages().guests;
  const [failed, action, pending] = useActionState(submitRsvp.bind(null, token), false);
  return (
    <form action={action}>
      {/* Locked while sending, so an edit made mid-send can't be lost. */}
      <fieldset disabled={pending} className="grid min-w-0 gap-5">
        {!guest && (
          <label className="field">
            {rsvp.yourName}
            <input className="input" name="name" autoComplete="name" maxLength={100} required />
          </label>
        )}
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">{rsvp.coming}</legend>
          {REPLIES.map((value) => (
            <label key={value} className="card flex cursor-pointer items-center gap-3 has-checked:border-accent">
              <input
                type="radio"
                name="status"
                value={value}
                defaultChecked={guest?.status === value}
                className="size-5 accent-accent"
                required
              />
              {rsvp.replies[value]}
            </label>
          ))}
        </fieldset>
        <label className="field">
          {rsvp.howMany}
          <input className="input w-24" type="number" name="party_size" min="1" max="20" defaultValue={guest?.party_size ?? 1} required />
        </label>
        <label className="field">
          {rsvp.note}
          <textarea className="input" name="note" rows={3} maxLength={500} defaultValue={guest?.note} placeholder={rsvp.noteHint} />
        </label>
        {failed && (
          <p role="alert" className="text-danger">
            {rsvp.failed}
          </p>
        )}
        <button className="btn">
          {pending ? rsvp.sending : rsvp.send}
        </button>
      </fieldset>
    </form>
  );
}
