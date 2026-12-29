import type { Metadata } from "next";
import { Suspense } from "react";
import { AddContact } from "@/components/contacts/add-contact";
import { ContactList } from "@/components/contacts/contact-list";
import { GroupList } from "@/components/contacts/group-list";
import { SubmitButton } from "@/components/submit-button";
import { loadAddressBook } from "@/lib/contacts";
import { isGoogleImportReady } from "@/lib/google-contacts";
import { requireUser } from "@/lib/supabase/server";
import { importFromGoogle } from "./actions";

export const metadata: Metadata = { title: "Contacts" };

export default function ContactsPage({ searchParams }: PageProps<"/contacts">) {
  return (
    <div className="grid gap-10">
      <header>
        <h1 className="text-3xl font-bold">Contacts</h1>
        <p className="mt-2 text-muted">Group people who come together, such as a family, and invite them all at once.</p>
        <Suspense>
          <Notice searchParams={searchParams} />
        </Suspense>
      </header>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <AddressBook />
      </Suspense>
    </div>
  );
}

async function AddressBook() {
  const { supabase } = await requireUser();
  const { contacts, groups } = await loadAddressBook(supabase);
  return (
    <>
      <GroupList contacts={contacts} groups={groups} />
      <section>
        <h2 className="text-xl font-semibold">People</h2>
        <div className="my-4 flex flex-wrap items-start gap-3">
          {isGoogleImportReady() && (
            <form action={importFromGoogle}>
              <SubmitButton className="btn">Import from Google</SubmitButton>
            </form>
          )}
          <AddContact />
        </div>
        {contacts.length === 0 ? <p className="text-muted">No contacts yet.</p> : <ContactList contacts={contacts} />}
      </section>
    </>
  );
}

async function Notice({ searchParams }: Pick<PageProps<"/contacts">, "searchParams">) {
  const { imported, error } = await searchParams;
  if (error) {
    return (
      <p role="alert" className="card mt-6 text-danger">
        {error === "cancelled"
          ? "Import cancelled. Nothing was changed."
          : "We couldn’t import your Google contacts. Please try again."}
      </p>
    );
  }
  if (imported) {
    return (
      <p role="status" className="card mt-6">
        Contacts imported from Google: {Number(imported) || 0}
      </p>
    );
  }
  return null;
}
