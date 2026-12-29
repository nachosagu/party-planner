import Link from "next/link";
import { Suspense, type ReactElement, type ReactNode } from "react";
import { signOut } from "@/app/login/actions";
import { requireUser } from "@/lib/supabase/server";

/** Header and page frame for signed-in pages. */
export function AppShell({ children }: { readonly children: ReactNode }): ReactElement {
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <nav className="flex items-center gap-4">
            <Link href="/events" className="py-3 font-bold">
              Party Planner
            </Link>
            <Link href="/contacts" className="py-3 underline">
              Contacts
            </Link>
          </nav>
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 text-sm">
            <Suspense>
              <UserEmail />
            </Suspense>
            <form action={signOut}>
              <button className="btn-link">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl px-5 py-10">
        <Suspense fallback={<p className="text-muted">Loading…</p>}>{children}</Suspense>
      </main>
    </>
  );
}

async function UserEmail() {
  const { email } = await requireUser();
  return <span className="min-w-0 break-all text-muted">{email}</span>;
}
