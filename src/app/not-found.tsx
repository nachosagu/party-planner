import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-lg px-5 py-24">
      <h1 className="text-3xl font-bold">We couldn’t find that</h1>
      <p className="mt-3 text-muted">The link may be incomplete, or the party was deleted.</p>
      <Link href="/" className="btn-secondary mt-6">
        Go to the home page
      </Link>
    </main>
  );
}
