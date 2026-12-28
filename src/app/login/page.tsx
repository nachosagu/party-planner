import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { SubmitButton } from "@/components/submit-button";
import { signInWithEmail, signInWithGoogle } from "./actions";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto w-full max-w-sm px-5 py-16">
      <h1 className="text-3xl font-bold">Sign in</h1>
      <p className="mt-2 text-muted">No password needed.</p>
      <Suspense>
        <Notice searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<div className="mt-8 h-29" />}>
        <GoogleSignIn />
      </Suspense>
      <form action={signInWithEmail} className="grid gap-3">
        <label className="field">
          Email
          <input className="input" type="email" name="email" autoComplete="email" required />
        </label>
        <SubmitButton className="btn-secondary">Email me a link</SubmitButton>
      </form>
    </main>
  );
}

/** Shown only when the Supabase project has Google turned on. */
async function GoogleSignIn() {
  await connection();
  if (!(await isGoogleEnabled())) return <div className="mt-8" />;
  return (
    <>
      <form action={signInWithGoogle} className="mt-8">
        <SubmitButton className="btn w-full">Continue with Google</SubmitButton>
      </form>
      <p className="my-6 text-center text-sm text-muted">or get a sign-in link by email</p>
    </>
  );
}

async function isGoogleEnabled() {
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
    });
    return response.ok && (await response.json()).external?.google === true;
  } catch {
    return false;
  }
}

async function Notice({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { sent, error } = await searchParams;
  if (sent) {
    return (
      <p role="status" className="card mt-6">
        Check your email and open the link in this browser.
      </p>
    );
  }
  if (error) {
    return (
      <p role="alert" className="card mt-6 text-danger">
        {error === "email"
          ? "We couldn’t send the email. Wait a minute and try again."
          : "Sign-in didn’t complete. Please try again."}
      </p>
    );
  }
  return null;
}
