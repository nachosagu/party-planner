import Link from "next/link";
import { Suspense, type ReactElement, type ReactNode } from "react";
import { signOut } from "@/app/login/actions";
import { getMessages } from "@/i18n/server";
import { requireUser } from "@/lib/supabase/server";

/** Header and page frame for signed-in pages. */
export async function AppShell({ children }: { readonly children: ReactNode }): Promise<ReactElement> {
  const { common, contacts, vendors } = await getMessages();
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <nav className="flex flex-wrap items-center gap-x-4">
            <Link href="/events" className="py-3 font-bold">
              Party Planner
            </Link>
            <Link href="/contacts" className="py-3 underline">
              {contacts.title}
            </Link>
            <Link href="/vendors/new" className="py-3 underline">
              {vendors.addBusiness}
            </Link>
          </nav>
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 text-sm">
            <Suspense>
              <ModerationLink />
            </Suspense>
            <Suspense>
              <UserEmail />
            </Suspense>
            <form action={signOut}>
              <button className="btn-link">{common.signOut}</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl px-5 py-10">
        <Suspense fallback={<p className="text-muted">{common.loading}</p>}>{children}</Suspense>
      </main>
    </>
  );
}

async function ModerationLink(): Promise<ReactElement | null> {
  const [{ supabase }, { moderation }] = await Promise.all([requireUser(), getMessages()]);
  const { data: isModerator } = await supabase.rpc("is_moderator");
  if (!isModerator) return null;
  return (
    <Link href="/moderation" className="py-3 underline">
      {moderation.title}
    </Link>
  );
}

async function UserEmail() {
  const { email } = await requireUser();
  return <span className="min-w-0 break-all text-muted">{email}</span>;
}
