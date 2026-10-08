/**
 * Facebook Data-Deletion Callback Route
 *
 * POST /api/auth/facebook/data-deletion
 *
 * Facebook requires any app that has used Facebook Login to expose this
 * endpoint. When a user removes your app from their Facebook account,
 * Facebook sends a signed_request to this URL. We must:
 *   1. Verify the HMAC-SHA256 signature using FACEBOOK_APP_SECRET.
 *   2. Schedule the matching user's data for deletion (no OTP/password required
 *      because this is a server-to-server callback, not a user action).
 *   3. Return a JSON response with a status URL and confirmation_code.
 *
 * Reference: https://developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback
 *
 * Note: This route lives at app/api/ (not app/[locale]/api/) because Facebook
 * calls it server-to-server with no locale context.
 */

import crypto from 'crypto';

import { NextResponse } from 'next/server';

import { getDbUserByFacebookIdData } from '@/features/auth/data/get-db-user-by-facebook-id.data';
import { verifyAndDecodeSignedRequest } from '@/features/auth/utils/verify-facebook-signed-request';
import { requestDeletionService } from '@/features/profile/services/deletion.service';

export async function POST(request: Request): Promise<Response> {
  const appSecret = process.env.FACEBOOK_APP_SECRET;
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://lanzate.app';

  if (!appSecret) {
    console.error('[Facebook Data Deletion] FACEBOOK_APP_SECRET is not configured.');
    return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
  }

  // ── 1. Parse the form body ────────────────────────────────────────────────

  let signedRequest: string;

  try {
    const formData = await request.formData();
    const raw = formData.get('signed_request');

    if (!raw || typeof raw !== 'string') {
      return NextResponse.json({ error: 'Missing signed_request' }, { status: 400 });
    }

    signedRequest = raw;
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  // ── 2. Verify HMAC-SHA256 signature ──────────────────────────────────────

  const payload = verifyAndDecodeSignedRequest(signedRequest, appSecret);

  if (!payload) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  // ── 3. Extract Facebook user ID ───────────────────────────────────────────

  const facebookUserId = payload['user_id'];

  if (!facebookUserId || typeof facebookUserId !== 'string') {
    return NextResponse.json({ error: 'Missing user_id in payload' }, { status: 400 });
  }

  // ── 4. Generate confirmation code ─────────────────────────────────────────

  const confirmationCode = crypto.randomUUID();

  // ── 5. Look up DB user and schedule deletion ──────────────────────────────

  try {
    const dbUser = await getDbUserByFacebookIdData(facebookUserId);

    if (dbUser) {
      // Merges this call's metadata into the SAME REQUEST log entry
      // requestDeletionService writes — must never be a second, separate
      // log row: cancelDeletionService recovers storefrontDisabledStoreIds
      // from that log, and a second row without that field used to get
      // picked up instead, silently breaking storefrontEnabled restoration
      // for any account whose deletion was ever requested via this webhook
      // (docs/account-store-branch-lifecycle.md §7).
      await requestDeletionService(dbUser.id, {
        reason: 'Facebook data deletion request',
        ipAddress: '0.0.0.0',
        userAgent: 'Facebook Data Deletion Callback',
        additionalData: {
          source: 'facebook_callback',
          confirmation_code: confirmationCode,
          facebook_user_id: facebookUserId,
        },
      });
    } else {
      console.warn(
        `[Facebook Data Deletion] No user found for Facebook user ID: ${facebookUserId}`,
      );
    }
  } catch (error) {
    // Log but return 200 — Facebook requires a valid response even on lookup failure.
    console.error('[Facebook Data Deletion] Error processing user lookup or deletion:', error);
  }

  // ── 6. Return the required response ──────────────────────────────────────

  return NextResponse.json({
    url: `${siteUrl}/deletion-status?id=${confirmationCode}`,
    confirmation_code: confirmationCode,
  });
}
