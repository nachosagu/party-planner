import Link from "next/link";
import { getMessages } from "@/i18n/server";

export default async function NotFound() {
  const { notFound } = (await getMessages()).common;
  return (
    <main className="mx-auto w-full max-w-lg px-5 py-24">
      <h1 className="text-3xl font-bold">{notFound.title}</h1>
      <p className="mt-3 text-muted">{notFound.text}</p>
      <Link href="/" className="btn-secondary mt-6">
        {notFound.home}
      </Link>
    </main>
  );
}
