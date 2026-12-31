"use client";

import type { ReactElement } from "react";
import { useCreateGuestContact } from "@/hooks/use-create-guest-contact";
import { useMessages } from "@/i18n/client";
import { Modal } from "../modal";
import { ContactFields } from "./contact-fields";
import { KindSelect } from "./kind-select";

interface NewGuestContactProps {
  readonly eventId: string;
  /** What was searched for. */
  readonly name: string;
  readonly onAdded: (name: string) => void;
  readonly onClose: () => void;
}

export function NewGuestContact({ eventId, name, onAdded, onClose }: NewGuestContactProps): ReactElement {
  const { common, guests } = useMessages();
  const t = guests.search;
  const { mutate, isPending, isError } = useCreateGuestContact(eventId);
  return (
    <Modal label={t.newContact} heading={t.newContact} closeLabel={common.close} onClose={onClose}>
      {/* It doesn't use a form action, because React would clear it after an error. */}
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (isPending) return;
          const form = new FormData(event.currentTarget);
          mutate(form, { onSuccess: () => onAdded(String(form.get("name")).trim()) });
        }}
      >
        <ContactFields defaults={{ name }} />
        <KindSelect name="kind" />
        {isError && (
          <p role="alert" className="text-sm text-danger">
            {t.failed}
          </p>
        )}
        <div className="flex flex-wrap gap-4">
          <button type="submit" className="btn" disabled={isPending} aria-busy={isPending}>
            {t.create}
          </button>
          <button type="button" className="btn-link" onClick={onClose}>
            {common.cancel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
