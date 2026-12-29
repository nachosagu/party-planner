import type { Metadata } from "next";
import { Suspense } from "react";
import { importFromGoogle } from "@/app/contacts/actions";
import { AddContact } from "@/components/contacts/add-contact";
import { ContactList } from "@/components/contacts/contact-list";
import { GroupList } from "@/components/contacts/group-list";
import { SubmitButton } from "@/components/submit-button";
import { getMessages } from "@/i18n/server";
import { loadAddressBook } from "@/lib/contacts";
import { isGoogleImportReady } from "@/lib/google-contacts";
import { requireUser } from "@/lib/supabase/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).contacts.title });

export default async function ContactsPage({ searchParams }: PageProps<"/[lang]/contacts">) {
  const { common, contacts } = await getMessages();
  return (
    <div className="grid gap-10">
      <header>
        <h1 className="text-3xl font-bold">{contacts.title}</h1>
        <p className="mt-2 text-muted">{contacts.intro}</p>
        <Suspense>
          <Notice searchParams={searchParams} />
        </Suspense>
      </header>
      <Suspense fallback={<p className="text-muted">{common.loading}</p>}>
        <AddressBook />
      </Suspense>
    </div>
  );
}

async function AddressBook() {
  const [{ supabase }, t] = await Promise.all([requireUser(), getMessages()]);
  const { contacts, groups } = await loadAddressBook(supabase);
  return (
    <>
      <GroupList contacts={contacts} groups={groups} />
      <section>
        <h2 className="text-xl font-semibold">{t.contacts.people}</h2>
        <div className="my-4 flex flex-wrap items-start gap-3">
          {isGoogleImportReady() && (
            <form action={importFromGoogle}>
              <SubmitButton className="btn">{t.contacts.import}</SubmitButton>
            </form>
          )}
          <AddContact />
        </div>
        {contacts.length === 0 ? <p className="text-muted">{t.contacts.none}</p> : <ContactList contacts={contacts} />}
      </section>
    </>
  );
}

async function Notice({ searchParams }: Pick<PageProps<"/[lang]/contacts">, "searchParams">) {
  const [{ imported, error }, { contacts }] = await Promise.all([searchParams, getMessages()]);
  if (error) {
    return (
      <p role="alert" className="card mt-6 text-danger">
        {error === "cancelled" ? contacts.importCancelled : contacts.importFailed}
      </p>
    );
  }
  if (imported) {
    return (
      <p role="status" className="card mt-6">
        {contacts.imported(Number(imported) || 0)}
      </p>
    );
  }
  return null;
}
