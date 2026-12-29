"use client";

import { useState, type ReactElement } from "react";
import { addContact } from "@/app/contacts/actions";
import { ContactForm } from "./contact-form";

export function AddContact(): ReactElement {
  const [open, setOpen] = useState(false);
  if (open) return <ContactForm action={addContact} onClose={() => setOpen(false)} />;
  return (
    <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>
      Add a contact
    </button>
  );
}
