import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { fetchGoogleContacts, GOOGLE_STATE_COOKIE } from "@/lib/google-contacts";
import { saveGoogleContacts } from "@/lib/save-google-contacts";
import { requireUser } from "@/lib/supabase/server";

/** Google sends the user back here after they allow or refuse access to their contacts. */
export async function GET(request: NextRequest): Promise<Response> {
  const { supabase } = await requireUser();
  const cookieStore = await cookies();
  // Set by `importFromGoogle`. It proves that this browser started the import.
  const [state, redirectUri] = cookieStore.get(GOOGLE_STATE_COOKIE)?.value.split(" ") ?? [];
  cookieStore.delete(GOOGLE_STATE_COOKIE);

  const params = request.nextUrl.searchParams;
  if (!state || !redirectUri || params.get("state") !== state) redirect("/contacts?error=google");
  if (params.get("error") === "access_denied") redirect("/contacts?error=cancelled");

  const imported = await importContacts(supabase, params.get("code") ?? "", redirectUri);
  redirect(imported === null ? "/contacts?error=google" : `/contacts?imported=${imported}`);
}

type Supabase = Awaited<ReturnType<typeof requireUser>>["supabase"];

async function importContacts(supabase: Supabase, code: string, redirectUri: string): Promise<number | null> {
  try {
    const contacts = await fetchGoogleContacts({ code, redirectUri });
    await saveGoogleContacts(supabase, contacts);
    return contacts.length;
  } catch (error) {
    console.error("Google contacts import failed:", error);
    return null;
  }
}
