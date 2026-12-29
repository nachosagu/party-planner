"use client";

import type { ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import type { Contact } from "@/lib/contacts";
import { SubmitButton } from "../submit-button";
import { KindSelect } from "./kind-select";

interface ContactFormProps {
  readonly action: (form: FormData) => Promise<void>;
  readonly contact?: Contact | undefined;
  readonly onClose: () => void;
}

export function ContactForm({ action, contact, onClose }: ContactFormProps): ReactElement {
  const { common, contacts } = useMessages();
  return (
    <form
      className="card grid w-full max-w-xl gap-4"
      action={async (form) => {
        await action(form);
        onClose();
      }}
    >
      {contact?.fromGoogle ? (
        <p className="text-sm text-muted">{contacts.editInGoogle}</p>
      ) : (
        <>
          <label className="field">
            {contacts.name}
            <input className="input" name="name" defaultValue={contact?.name} maxLength={100} pattern=".*\S.*" required />
          </label>
          <label className="field">
            {contacts.phone}
            <input className="input" type="tel" name="phone" defaultValue={contact?.phone} maxLength={50} />
          </label>
          <label className="field">
            {contacts.email}
            <input className="input" type="email" name="email" defaultValue={contact?.email} maxLength={320} />
          </label>
        </>
      )}
      <KindSelect name="kind" defaultValue={contact?.kind} />
      <div className="flex gap-4">
        <SubmitButton className="btn">{contact ? contacts.save : contacts.addSubmit}</SubmitButton>
        <button type="button" className="btn-link" onClick={onClose}>
          {common.cancel}
        </button>
      </div>
    </form>
  );
}
