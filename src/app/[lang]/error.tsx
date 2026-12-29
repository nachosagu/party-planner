"use client";

import { useMessages } from "@/i18n/client";

export default function ErrorPage() {
  const { error } = useMessages().common;
  return (
    <main className="mx-auto w-full max-w-lg px-5 py-24">
      <h1 className="text-3xl font-bold">{error.title}</h1>
      <p className="mt-3 text-muted">{error.text}</p>
      <button className="btn mt-6" onClick={() => window.location.reload()}>
        {error.reload}
      </button>
    </main>
  );
}
