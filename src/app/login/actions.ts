"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { RETURN_PATH_COOKIE } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";
import { safePath } from "@/utils/safe-path";

async function callbackUrl() {
  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;
  // Supabase only redirects to URLs on the project's allow list.
  return `${origin}/auth/callback`;
}

/** Remembers the page that asked to sign in, or forgets an older one. */
async function rememberReturnPath(form: FormData): Promise<void> {
  const cookieStore = await cookies();
  const next = safePath(String(form.get("next") ?? ""));
  if (next) cookieStore.set(RETURN_PATH_COOKIE, next, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 3600 });
  else cookieStore.delete(RETURN_PATH_COOKIE);
}

export async function signInWithGoogle(formData: FormData) {
  await rememberReturnPath(formData);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: await callbackUrl() },
  });
  if (error || !data.url) redirect("/login?error=signin");
  redirect(data.url);
}

export async function signInWithEmail(formData: FormData) {
  await rememberReturnPath(formData);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: String(formData.get("email") ?? "").trim(),
    options: { emailRedirectTo: await callbackUrl() },
  });
  redirect(error ? "/login?error=email" : "/login?sent=1");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
