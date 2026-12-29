import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { RETURN_PATH_COOKIE } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";
import { safePath } from "@/utils/safe-path";

export async function GET(request: NextRequest): Promise<Response> {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const cookieStore = await cookies();
      const next = safePath(cookieStore.get(RETURN_PATH_COOKIE)?.value);
      cookieStore.delete(RETURN_PATH_COOKIE);
      redirect(next ?? "/events");
    }
  }
  redirect("/login?error=signin");
}
