import Link from "next/link";
import { Suspense, type ReactElement, type ReactNode } from "react";
import { signOut } from "@/app/login/actions";
import { getMessages } from "@/i18n/server";
import { requireUser } from "@/lib/supabase/server";

interface AppShellProps {
  readonly children: ReactNode;
  /** Stays at the left edge of the window, beside the page. */
  readonly sidenav?: ReactNode;
}

/** Header and page frame for signed-in pages. */
export async function AppShell({ children, sidenav }: AppShellProps): Promise<ReactElement> {
  const { common, contacts, vendors } = await getMessages();
  const page = <Suspense fallback={<p className="text-muted">{common.loading}</p>}>{children}</Suspense>;
  return (
    <>
      <header className="border-b border-line">
        <div className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3 ${sidenav ? "" : "mx-auto max-w-4xl"}`}>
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
      {sidenav ? (
        <div className="flex flex-1">
          <aside className="w-18 shrink-0 border-r border-line md:w-56">{sidenav}</aside>
          <main className="min-w-0 flex-1 px-4 py-8 md:px-8 md:py-10">
            <div className="mx-auto max-w-4xl">{page}</div>
          </main>
        </div>
      ) : (
        <main className="mx-auto w-full max-w-4xl px-5 py-10">{page}</main>
      )}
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
