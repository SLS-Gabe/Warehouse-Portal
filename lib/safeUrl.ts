// Guard URLs that come from the Q&A API before putting them in href/src.
// React escapes text but NOT URL schemes, so a `javascript:` or `data:` URL in
// an <a href> would execute on click. Allow only http(s) (absolute) and rooted
// relative paths; everything else returns undefined so the caller can skip it.
export function safeUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();

  // Rooted relative path ("/path"), but not protocol-relative ("//host") or a
  // backslash trick ("/\\host").
  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return undefined;
    return trimmed;
  }

  try {
    const u = new URL(trimmed);
    if (u.protocol === "http:" || u.protocol === "https:") return trimmed;
  } catch {
    /* not an absolute URL */
  }
  return undefined;
}
