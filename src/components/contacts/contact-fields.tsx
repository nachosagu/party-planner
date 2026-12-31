import type { ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import type { Contact } from "@/lib/contacts";

interface ContactFieldsProps {
  readonly defaults?: Partial<Pick<Contact, "name" | "phone" | "email">> | undefined;
}

export function ContactFields({ defaults }: ContactFieldsProps): ReactElement {
  const { contacts } = useMessages();
  return (
    <>
      <label className="field">
        {contacts.name}
        <input className="input" name="name" defaultValue={defaults?.name} maxLength={100} pattern=".*\S.*" required />
      </label>
      <label className="field">
        {contacts.phone}
        <input className="input" type="tel" name="phone" defaultValue={defaults?.phone} maxLength={50} />
      </label>
      <label className="field">
        {contacts.email}
        <input className="input" type="email" name="email" defaultValue={defaults?.email} maxLength={320} />
      </label>
    </>
  );
}
