import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-24">
      <h1 className="text-5xl font-bold tracking-tight text-balance">Plan the party, not the spreadsheet</h1>
      <p className="mt-5 text-lg text-muted">
        Keep the guest list, to-dos, shopping and budget in one place. Guests reply from a link, with no account.
      </p>
      <Link href="/events" className="btn mt-8">
        Start planning
      </Link>
    </main>
  );
}
