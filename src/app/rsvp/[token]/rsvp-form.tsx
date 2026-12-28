"use client";

import { useActionState } from "react";
import type { Invitation } from "@/lib/database.types";
import { submitRsvp } from "./actions";

const REPLIES = [
  ["yes", "I’ll be there"],
  ["maybe", "Maybe"],
  ["no", "Can’t make it"],
] as const;

export function RsvpForm({ token, guest }: { token: string; guest: Invitation["guest"] }) {
  const [error, action, pending] = useActionState(submitRsvp.bind(null, token), null);
  return (
    <form action={action}>
      {/* Locked while sending, so an edit made mid-send can't be lost. */}
      <fieldset disabled={pending} className="grid min-w-0 gap-5">
        {!guest && (
          <label className="field">
            Your name
            <input className="input" name="name" autoComplete="name" maxLength={100} required />
          </label>
        )}
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Are you coming?</legend>
          {REPLIES.map(([value, label]) => (
            <label key={value} className="card flex cursor-pointer items-center gap-3 has-checked:border-accent">
              <input
                type="radio"
                name="status"
                value={value}
                defaultChecked={guest?.status === value}
                className="size-5 accent-accent"
                required
              />
              {label}
            </label>
          ))}
        </fieldset>
        <label className="field">
          How many people, including you?
          <input className="input w-24" type="number" name="party_size" min="1" max="20" defaultValue={guest?.party_size ?? 1} required />
        </label>
        <label className="field">
          Note for the host (optional)
          <textarea className="input" name="note" rows={3} maxLength={500} defaultValue={guest?.note} placeholder="Allergies, arrival time…" />
        </label>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button className="btn">
          {pending ? "Sending…" : "Send reply"}
        </button>
      </fieldset>
    </form>
  );
}
