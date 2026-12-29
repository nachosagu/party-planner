"use client";

import { useState, type ReactElement } from "react";
import { deleteContact, updateContact } from "@/app/contacts/actions";
import { useMessages } from "@/i18n/client";
import type { Contact } from "@/lib/contacts";
import { matchesSearch } from "@/utils/matches-search";
import { ConfirmDelete } from "./confirm-delete";
import { ContactForm } from "./contact-form";

const MAX_SHOWN = 50;

export function ContactList({ contacts }: { readonly contacts: ReadonlyArray<Contact> }): ReactElement {
  const t = useMessages().contacts;
  const [search, setSearch] = useState("");
  const found = contacts.filter((c) => matchesSearch(search, [c.name, c.phone, c.email]));
  const shown = found.slice(0, MAX_SHOWN);
  return (
    <>
      <input
        className="input w-full"
        type="search"
        aria-label={t.search}
        placeholder={t.searchHint}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <p role="status" className="mt-2 text-sm text-muted">
        {found.length > shown.length ? t.showing(shown.length, found.length) : t.found(found.length)}
      </p>
      <ul className="mt-2 divide-y divide-line">
        {shown.map((contact) => (
          <ContactItem key={contact.id} contact={contact} />
        ))}
      </ul>
    </>
  );
}

function ContactItem({ contact }: { readonly contact: Contact }): ReactElement {
  const { common, contacts } = useMessages();
  const [editing, setEditing] = useState(false);
  const { id, name, phone, email, kind } = contact;
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-40 flex-1">
        <p className="font-medium break-words">
          {name}
          {kind === "child" && <span className="font-normal text-muted"> · {contacts.kid}</span>}
        </p>
        <p className="text-sm break-words text-muted">{[phone, email].filter(Boolean).join(" · ")}</p>
      </div>
      <button type="button" className="btn-link" aria-label={common.editNamed(name)} onClick={() => setEditing(!editing)}>
        {common.edit}
      </button>
      <ConfirmDelete
        action={deleteContact.bind(null, id)}
        label={common.removeNamed(name)}
        question={contacts.confirmRemove(name)}
      />
      {editing && (
        <ContactForm action={updateContact.bind(null, id)} contact={contact} onClose={() => setEditing(false)} />
      )}
    </li>
  );
}
