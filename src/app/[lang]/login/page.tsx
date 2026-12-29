import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { signInWithEmail, signInWithGoogle } from "@/app/login/actions";
import { SubmitButton } from "@/components/submit-button";
import { getMessages } from "@/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).common.login.title });

export default async function LoginPage({ searchParams }: PageProps<"/[lang]/login">) {
  const { login } = (await getMessages()).common;
  return (
    <main className="mx-auto w-full max-w-sm px-5 py-16">
      <h1 className="text-3xl font-bold">{login.title}</h1>
      <p className="mt-2 text-muted">{login.noPassword}</p>
      <Suspense>
        <Notice searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<div className="mt-8 h-29" />}>
        <GoogleSignIn searchParams={searchParams} />
      </Suspense>
      <form action={signInWithEmail} className="grid gap-3">
        <Suspense>
          <ReturnPath searchParams={searchParams} />
        </Suspense>
        <label className="field">
          {login.email}
          <input className="input" type="email" name="email" autoComplete="email" required />
        </label>
        <SubmitButton className="btn-secondary">{login.sendLink}</SubmitButton>
      </form>
    </main>
  );
}

type LoginParams = Pick<PageProps<"/[lang]/login">, "searchParams">;

/** The page to go back to after signing in. */
async function ReturnPath({ searchParams }: LoginParams) {
  const { next } = await searchParams;
  return typeof next === "string" ? <input type="hidden" name="next" value={next} /> : null;
}

/** Shown only when the Supabase project has Google turned on. */
async function GoogleSignIn({ searchParams }: LoginParams) {
  await connection();
  if (!(await isGoogleEnabled())) return <div className="mt-8" />;
  const { login } = (await getMessages()).common;
  return (
    <>
      <form action={signInWithGoogle} className="mt-8">
        <ReturnPath searchParams={searchParams} />
        <SubmitButton className="btn w-full">{login.google}</SubmitButton>
      </form>
      <p className="my-6 text-center text-sm text-muted">{login.orEmail}</p>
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

async function Notice({ searchParams }: LoginParams) {
  const [{ sent, error }, { common }] = await Promise.all([searchParams, getMessages()]);
  const { login } = common;
  if (sent) {
    return (
      <p role="status" className="card mt-6">
        {login.sent}
      </p>
    );
  }
  if (error) {
    return (
      <p role="alert" className="card mt-6 text-danger">
        {error === "email" ? login.emailFailed : login.failed}
      </p>
    );
  }
  return null;
}
