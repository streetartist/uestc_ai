/** Account redirects stay on the main site or the single trusted API platform. */
export function accountRedirect(next: string | null): string {
  if (!next || next.includes("\\") || [...next].some(char => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127)) return "/dashboard";
  if (next.startsWith("/") && !next.startsWith("//")) return next;
  try {
    const target = new URL(next);
    const platform = new URL(process.env.NEXT_PUBLIC_API_PLATFORM_URL || "https://api.uestcai.top");
    if (target.origin === platform.origin && !target.username && !target.password
      && target.pathname === "/auth/main-site/callback") return target.href;
  } catch { /* Invalid destinations fall back to the account dashboard. */ }
  return "/dashboard";
}
