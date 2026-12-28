"use client";

export default function ErrorPage() {
  return (
    <main className="mx-auto w-full max-w-lg px-5 py-24">
      <h1 className="text-3xl font-bold">Something went wrong</h1>
      <p className="mt-3 text-muted">Your last change may not have been saved. Reload the page and try again.</p>
      <button className="btn mt-6" onClick={() => window.location.reload()}>
        Reload
      </button>
    </main>
  );
}
