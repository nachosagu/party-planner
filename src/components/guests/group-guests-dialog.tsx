"use client";

import type { ReactElement } from "react";
import { useGroupGuests } from "@/hooks/use-group-guests";
import { useMessages } from "@/i18n/client";
import { MAX_GROUP_MEMBERS } from "@/lib/contacts";
import { Modal } from "../modal";
import type { SelectableGuest } from "./guest-selection";

interface GroupGuestsDialogProps {
  readonly eventId: string;
  readonly guests: ReadonlyArray<SelectableGuest>;
  readonly onSaved: (name: string) => void;
  readonly onClose: () => void;
}

/** Asks for the name of the new group. */
export function GroupGuestsDialog({ eventId, guests, onSaved, onClose }: GroupGuestsDialogProps): ReactElement {
  const { common, contacts, guests: messages } = useMessages();
  const t = messages.grouping;
  const { mutate, isPending, isError } = useGroupGuests(eventId);
  const isTooBig = guests.length > MAX_GROUP_MEMBERS;
  return (
    <Modal label={t.title} heading={t.title} closeLabel={common.close} onClose={onClose}>
      {/* It doesn't use a form action, because React would clear it after an error. */}
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (isPending) return;
          const name = String(new FormData(event.currentTarget).get("name")).trim();
          mutate({ name, guestIds: guests.map(({ id }) => id) }, { onSuccess: () => onSaved(name) });
        }}
      >
        <p className="text-sm text-muted">{t.hint}</p>
        <label className="field">
          {contacts.groups.name}
          <input className="input" name="name" placeholder={contacts.groups.nameHint} maxLength={100} pattern=".*\S.*" required />
        </label>
        <div>
          <p className="text-sm font-medium">{contacts.groups.members(guests.length)}</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {guests.map(({ id, name }) => (
              <li key={id} className="min-w-0 rounded-lg border border-line px-3 py-1 text-sm break-words">
                {name}
              </li>
            ))}
          </ul>
        </div>
        {(isTooBig || isError) && (
          <p role="alert" className="text-sm text-danger">
            {isTooBig ? contacts.groups.tooMany(MAX_GROUP_MEMBERS) : t.failed}
          </p>
        )}
        <div className="flex flex-wrap gap-4">
          <button type="submit" className="btn" disabled={isPending || isTooBig} aria-busy={isPending}>
            {contacts.groups.save}
          </button>
          <button type="button" className="btn-link" onClick={onClose}>
            {common.cancel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
