import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/login/actions";
import { requireUser } from "@/lib/supabase/server";

export default function EventsLayout({ children }: LayoutProps<"/events">) {
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <Link href="/events" className="font-bold">
            Party Planner
          </Link>
          <div className="flex items-center gap-4 text-sm">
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
  return <span className="text-muted">{email}</span>;
}
