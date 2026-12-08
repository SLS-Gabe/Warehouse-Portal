import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_ENABLED, SUPABASE_URL, SUPABASE_ANON_KEY, ALLOWED_EMAIL_DOMAIN } from "./config";

const PUBLIC_PATHS = ["/login", "/auth"];

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

function toLogin(request: NextRequest, error?: string): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = error ? `?error=${error}` : "";
  return NextResponse.redirect(url);
}

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });

  if (!AUTH_ENABLED) {
    // Fail CLOSED in production: if auth config is missing, deny rather than
    // silently serving the portal to everyone. Open only in local dev.
    if (process.env.NODE_ENV === "production" && !isPublic(request.nextUrl.pathname)) {
      return toLogin(request, "auth");
    }
    return response;
  }

  const supabase = createServerClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Enforce the allowed domain on EVERY request, not just at the sign-in
  // callback — the Supabase project is shared with apps that issue non-company
  // identities (magic-link / shared floor-phone logins), and any of those would
  // otherwise satisfy a bare "is there a user" check.
  const email = user?.email?.toLowerCase();
  const allowed = Boolean(email && email.endsWith(`@${ALLOWED_EMAIL_DOMAIN}`));

  if (!allowed && !isPublic(request.nextUrl.pathname)) {
    return toLogin(request, user ? "domain" : undefined);
  }

  return response;
}
