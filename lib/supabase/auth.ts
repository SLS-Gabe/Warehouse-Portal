import { createClient } from "./server";
import { AUTH_ENABLED, ALLOWED_EMAIL_DOMAIN } from "./config";

// Server-side authorization helper. Do NOT rely on middleware alone to gate
// mutations — Next.js guidance is explicit about this, and middleware has had
// bypass CVEs. Every server action calls requireUser() so it fails closed.

export class NotAuthorizedError extends Error {
  constructor(message = "You need to sign in with your SidelineSwap account.") {
    super(message);
    this.name = "NotAuthorizedError";
  }
}

export type AuthedUser = { email: string; name?: string };

function domainOk(email: string | undefined | null): email is string {
  return Boolean(email && email.toLowerCase().endsWith(`@${ALLOWED_EMAIL_DOMAIN}`));
}

/**
 * Returns the current authorized user or throws NotAuthorizedError.
 * Fails CLOSED: if auth isn't configured, we deny in production rather than
 * letting an unauthenticated caller through.
 */
export async function requireUser(): Promise<AuthedUser> {
  if (!AUTH_ENABLED) {
    if (process.env.NODE_ENV === "production") {
      throw new NotAuthorizedError("Authentication isn't configured.");
    }
    return { email: `dev@${ALLOWED_EMAIL_DOMAIN}`, name: "Dev" }; // local only
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const email = user?.email?.toLowerCase();
  if (!domainOk(email)) throw new NotAuthorizedError();

  const name = (user?.user_metadata?.full_name as string | undefined) || undefined;
  return { email, name };
}
