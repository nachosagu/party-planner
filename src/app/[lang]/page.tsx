import Link from "next/link";
import { getMessages } from "@/i18n/server";

export default async function Home() {
  const { site } = (await getMessages()).common;
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-24">
      <h1 className="text-5xl font-bold tracking-tight text-balance">{site.headline}</h1>
      <p className="mt-5 text-lg text-muted">
        {site.pitch}
      </p>
      <Link href="/events" className="btn mt-8">
        {site.start}
      </Link>
    </main>
  );
}
