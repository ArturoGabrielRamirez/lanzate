/**
 * notFoundOrThrow tests
 *
 * Verify which failures of a data-loading action become a 404 (expected business
 * failures, which come back as i18n keys) and which are thrown so the route's error
 * boundary can show a retry (unexpected failures).
 */

import { describe, expect, it } from 'bun:test';

import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw';

function catchError(fn: () => void): (Error & { digest?: string }) | null {
  try {
    fn();
    return null;
  } catch (error) {
    return error as Error & { digest?: string };
  }
}

describe('notFoundOrThrow', () => {
  it('shows the 404 page when the record does not exist', () => {
    const error = catchError(() => notFoundOrThrow({ message: 'orders.errors.notFound' }));
    expect(error?.digest).toContain('404');
  });

  it('shows the 404 page for a Prisma "record not found"', () => {
    const error = catchError(() => notFoundOrThrow({ message: 'global.prisma.recordNotFound' }));
    expect(error?.digest).toContain('404');
  });

  it('throws on an unexpected key so the error boundary shows a retry', () => {
    const error = catchError(() => notFoundOrThrow({ message: 'global.errors.unexpected' }));
    expect(error?.digest).toBeUndefined();
    expect(error?.message).toBe('global.errors.unexpected');
  });

  it('throws on any other Prisma error', () => {
    const error = catchError(() => notFoundOrThrow({ message: 'global.prisma.uniqueConstraint' }));
    expect(error?.digest).toBeUndefined();
  });

  it('throws when the message is raw error text and not a key', () => {
    const error = catchError(() => notFoundOrThrow({ message: "Can't reach database server at db:5432" }));
    expect(error?.message).toContain('database server');
    expect(error?.digest).toBeUndefined();
  });

  it('throws when there is no message at all', () => {
    const error = catchError(() => notFoundOrThrow({}));
    expect(error?.message).toBe('global.errors.unexpected');
  });
});
