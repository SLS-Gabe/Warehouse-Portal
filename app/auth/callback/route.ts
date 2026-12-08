import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { AUTH_ENABLED, ALLOWED_EMAIL_DOMAIN } from "@/lib/supabase/config";

// Google (via Supabase) redirects here with ?code=. We exchange it for a
// session, then enforce the @sidelineswap.com domain server-side — hd= alone
// is not a real check, since anyone can strip it from the URL.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // Only allow a rooted, local path — never "//host", "/\host" or an absolute
  // URL — so ?next= can't be used as an open redirect.
  const rawNext = searchParams.get("next") ?? "/";
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/\\")
      ? rawNext
      : "/";

  // Behind Vercel's proxy, build the redirect from the forwarded host — but only
  // trust it if it's one of our own hosts, so a spoofed Host header can't turn
  // the post-login redirect into an off-site redirect. Otherwise fall back to
  // the request's own origin.
  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocal = process.env.NODE_ENV === "development";
  const hostAllowed =
    !!forwardedHost &&
    (forwardedHost === process.env.NEXT_PUBLIC_SITE_HOST ||
      forwardedHost === new URL(origin).host ||
      /^warehouse-portal[a-z0-9-]*\.vercel\.app$/.test(forwardedHost));
  const base = isLocal || !hostAllowed ? origin : `https://${forwardedHost}`;

  if (!AUTH_ENABLED) return NextResponse.redirect(`${base}/`);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const email = (user?.email ?? "").toLowerCase();
      if (!email.endsWith(`@${ALLOWED_EMAIL_DOMAIN}`)) {
        await supabase.auth.signOut();
        return NextResponse.redirect(`${base}/login?error=domain`);
      }
      return NextResponse.redirect(`${base}${next}`);
    }
  }

  return NextResponse.redirect(`${base}/login?error=auth`);
}
