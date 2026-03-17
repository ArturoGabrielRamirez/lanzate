import { NextResponse } from 'next/server';

import { prisma } from '@/lib/prisma';

/**
 * GET /api/email-change-confirm?requestId=xxx
 *
 * Unauthenticated endpoint called from the /auth/email-confirmed page
 * to mark the old email as confirmed (step 1 of 2).
 *
 * No session is available in the confirmation tab — the requestId (CUID)
 * acts as a safe-enough token since:
 * - CUIDs are 25 random base36 chars (~128 bits of entropy)
 * - The operation is non-sensitive: only updates a UI flag, never changes the email
 * - The email change itself is controlled exclusively by Supabase
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const requestId = url.searchParams.get('requestId');

  if (!requestId) {
    return NextResponse.json({ error: 'Missing requestId' }, { status: 400 });
  }

  try {
    const record = await prisma.emailChangeRequest.findFirst({
      where: {
        id: requestId,
        completed: false,
        cancelledAt: null,
        oldEmailConfirmed: false,
      },
    });

    if (!record) {
      // Already confirmed or not found — return 200 so the page doesn't show an error
      return NextResponse.json({ ok: true });
    }

    await prisma.emailChangeRequest.update({
      where: { id: requestId },
      data: {
        oldEmailConfirmed: true,
        oldEmailConfirmedAt: new Date(),
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[email-change-confirm] Error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
