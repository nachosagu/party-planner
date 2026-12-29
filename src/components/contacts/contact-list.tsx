"use client";

import { useState, type ReactElement } from "react";
import { deleteContact, updateContact } from "@/app/contacts/actions";
import type { Contact } from "@/lib/contacts";
import { matchesSearch } from "@/utils/matches-search";
import { ConfirmDelete } from "./confirm-delete";
import { ContactForm } from "./contact-form";

const MAX_SHOWN = 50;

export function ContactList({ contacts }: { readonly contacts: ReadonlyArray<Contact> }): ReactElement {
  const [search, setSearch] = useState("");
  const found = contacts.filter((c) => matchesSearch(search, [c.name, c.phone, c.email]));
  const shown = found.slice(0, MAX_SHOWN);
  return (
    <>
      <input
        className="input w-full"
        type="search"
        aria-label="Search contacts"
        placeholder="Search by name, phone or email"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <p role="status" className="mt-2 text-sm text-muted">
        {found.length > shown.length
          ? `Showing ${shown.length} of ${found.length}. Search to find the rest.`
          : `${found.length} found`}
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
  const [editing, setEditing] = useState(false);
  const { id, name, phone, email, kind } = contact;
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-40 flex-1">
        <p className="font-medium break-words">
          {name}
          {kind === "child" && <span className="font-normal text-muted"> · Kid</span>}
        </p>
        <p className="text-sm break-words text-muted">{[phone, email].filter(Boolean).join(" · ")}</p>
      </div>
      <button type="button" className="btn-link" aria-label={`Edit ${name}`} onClick={() => setEditing(!editing)}>
        Edit
      </button>
      <ConfirmDelete
        action={deleteContact.bind(null, id)}
        label={`Remove ${name}`}
        question={`Remove ${name} from your contacts and groups?`}
      />
      {editing && (
        <ContactForm action={updateContact.bind(null, id)} contact={contact} onClose={() => setEditing(false)} />
      )}
    </li>
  );
}
