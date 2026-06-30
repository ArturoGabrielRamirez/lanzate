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

import { prisma } from '@/features/core';
import { createDeletionLogData } from '@/features/profile/data/create-deletion-log.data';
import { requestDeletionService } from '@/features/profile/services/deletion.service';

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Parses and verifies a Facebook signed_request.
 *
 * Facebook encodes the value as "<base64url_sig>.<base64url_payload>".
 * We re-compute the HMAC-SHA256 of the raw payload string (before base64
 * decoding) and compare it byte-for-byte against the provided signature.
 *
 * @returns The decoded JSON payload on success, or null for any invalid input.
 */
function verifyAndDecodeSignedRequest(
  signedRequest: string,
  appSecret: string,
): Record<string, unknown> | null {
  const dotIndex = signedRequest.indexOf('.');
  if (dotIndex === -1) return null;

  const encodedSig = signedRequest.slice(0, dotIndex);
  const encodedPayload = signedRequest.slice(dotIndex + 1);

  // Decode the provided signature from base64url
  const sig = Buffer.from(encodedSig.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

  // Compute the expected HMAC-SHA256 of the raw (still base64url) payload string
  const expectedSig = crypto
    .createHmac('sha256', appSecret)
    .update(encodedPayload)
    .digest();

  // Guard against length mismatch before timingSafeEqual (it throws on different lengths)
  if (sig.length !== expectedSig.length) return null;

  const signaturesMatch = crypto.timingSafeEqual(sig, expectedSig);
  if (!signaturesMatch) return null;

  // Decode the JSON payload
  try {
    const json = Buffer.from(
      encodedPayload.replace(/-/g, '+').replace(/_/g, '/'),
      'base64',
    ).toString('utf8');
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

// ── Route handler ─────────────────────────────────────────────────────────────

/**
 * POST handler for the Facebook data-deletion callback.
 *
 * Facebook sends the request as `application/x-www-form-urlencoded` with a
 * single field: `signed_request`.
 */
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

  // ── 5. Look up our DB user via the auth.identities table ─────────────────
  //
  // When a user signs in with Facebook, Supabase records their Facebook user
  // ID as the `sub` field inside the `identity_data` JSON column of
  // `auth.identities`. We query that table to find the matching Supabase UUID,
  // then resolve our internal User row via supabaseId.

  try {
    const identities = await prisma.$queryRaw<{ user_id: string }[]>`
      SELECT user_id
      FROM auth.identities
      WHERE provider = 'facebook'
        AND identity_data->>'sub' = ${facebookUserId}
      LIMIT 1
    `;

    if (identities.length > 0) {
      const supabaseUserId = identities[0].user_id;

      const dbUser = await prisma.user.findFirst({
        where: { supabaseId: supabaseUserId },
        select: { id: true },
      });

      if (dbUser) {
        // Schedule deletion — server-to-server, no OTP or password required
        await requestDeletionService(dbUser.id, {
          reason: 'Facebook data deletion request',
          ipAddress: '0.0.0.0',
          userAgent: 'Facebook Data Deletion Callback',
        });

        // Create a separate log entry that carries the confirmation_code so the
        // public status page can look it up via additionalData->>'confirmation_code'.
        await createDeletionLogData({
          userId: dbUser.id,
          action: 'REQUEST',
          reason: 'Facebook data deletion request',
          additionalData: {
            source: 'facebook_callback',
            confirmation_code: confirmationCode,
            facebook_user_id: facebookUserId,
          },
        });
      } else {
        console.warn(
          `[Facebook Data Deletion] No DB user found for Supabase ID: ${supabaseUserId}`,
        );
      }
    } else {
      console.warn(
        `[Facebook Data Deletion] No identity found for Facebook user ID: ${facebookUserId}`,
      );
    }
  } catch (error) {
    // Log the error but still return a valid response — Facebook requires a 200
    // even when we can't locate the user in our database.
    console.error('[Facebook Data Deletion] Error processing user lookup or deletion:', error);
  }

  // ── 6. Return the required response ──────────────────────────────────────

  return NextResponse.json({
    url: `${siteUrl}/deletion-status?id=${confirmationCode}`,
    confirmation_code: confirmationCode,
  });
}
