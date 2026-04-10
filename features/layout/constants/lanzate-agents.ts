/**
 * Lanzate internal agent email whitelist.
 *
 * Used to restrict access to internal tooling (e.g. the support reply page)
 * and to conditionally render agent-only UI (e.g. the reply link in the header).
 *
 * Add emails here to grant access to new agents.
 */
export const LANZATE_AGENTS: readonly string[] = [
  'jiamafox@gmail.com',
  'horacio.estevez@gmail.com',
];
