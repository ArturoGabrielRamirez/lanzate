/**
 * Whether the user must go through the terms gate (/accept-terms).
 *
 * Two reasons, either is enough:
 * - the accepted version is older than the published one (only when a version is published), or
 * - there is no birth date saved yet, so the 18+ check is still missing. This one does not depend
 *   on any published text: it also covers users who accepted before the birth date was asked.
 */
export function needsTermsAcceptance(
    user: { termsAcceptedVersion: number; birthDate: Date | null },
    publishedVersion: number | undefined,
): boolean {
    const outdated = publishedVersion !== undefined && publishedVersion > 0 && user.termsAcceptedVersion < publishedVersion;
    return outdated || !user.birthDate;
}
