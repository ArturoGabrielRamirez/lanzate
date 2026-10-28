/**
 * Fixed time zone for showing moments (dates with a time) and for deciding
 * what "today" is — first version of the date analysis in
 * agent-os/refactor-log.md (3k): Argentina for moments, UTC for calendar dates
 * such as lot expiries. Servers run in UTC, so code that formats or compares
 * on the server must pass this zone explicitly.
 */
export const DEFAULT_TIME_ZONE = 'America/Argentina/Buenos_Aires';
