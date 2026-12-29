import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { LANGUAGE_COOKIE, toLanguage } from "@/i18n/config";
import { AUTH_COOKIE } from "@/lib/supabase/auth-cookie";

const isRouteHandler = (path: string): boolean => /^\/(api|contacts\/google)\//.test(path);

/** Pages live under app/[lang], but their addresses don't show the language, so shared links work for everyone. */
function forward(request: NextRequest): NextResponse {
  if (isRouteHandler(request.nextUrl.pathname)) return NextResponse.next({ request });
  const url = request.nextUrl.clone();
  url.pathname = `/${toLanguage(request.cookies.get(LANGUAGE_COOKIE)?.value)}${url.pathname}`;
  return NextResponse.rewrite(url, { request });
}

// Picks the language and keeps the Supabase session fresh. Pages and actions do their own access checks.
export async function proxy(request: NextRequest): Promise<NextResponse> {
  let response = forward(request);
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: { name: AUTH_COOKIE },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = forward(request);
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        },
      },
    },
  );
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  // Everything except the sign-in callback, Next.js itself and files such as the icon.
  matcher: ["/((?!auth/|_next/|.*\\..*).*)"],
};
