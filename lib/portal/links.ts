/**
 * The patient portal's sign-in address, for a clinic.
 *
 * Nothing here touches the server, so the screens that hand the address to a
 * patient import it. The desk used to give out `/portal/login?clinic=…` on its
 * own — a path, not a link — and a patient who was sent that had nothing they
 * could open (the owner, 23 November 2026).
 */

/** The path, with the clinic's slug encoded. Without a slug, the bare page. */
export function portalLoginPath(slug: string | null | undefined): string {
  return slug ? `/portal/login?clinic=${encodeURIComponent(slug)}` : '/portal/login'
}

/**
 * The whole address, `https://host/portal/login?clinic=…`.
 *
 * `origin` is where this deployment is being used from — see `useOrigin`. An
 * empty origin, on the server's render, gives the path alone.
 */
export function portalLoginUrl(origin: string, slug: string | null | undefined): string {
  return `${origin.replace(/\/+$/, '')}${portalLoginPath(slug)}`
}
