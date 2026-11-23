/**
 * /auth/confirm: the reset-password email link.
 * It verifies the hash on the server and always lands on the update page, never on a URL taken from the query.
 */
import { beforeEach, describe, expect, it, mock } from 'bun:test';

const verifyOtp = mock(async (_args: { type: string; token_hash: string }) => ({ error: null as { message: string } | null }));

mock.module('@/lib/supabase/server', () => ({
    createClient: async () => ({ auth: { verifyOtp } }),
}));

const { GET } = await import('@/app/auth/confirm/route');

const BASE = 'https://lanzate.app/auth/confirm';

describe('GET /auth/confirm', () => {
    beforeEach(() => verifyOtp.mockClear());

    it('verifies a valid link and lands on the update page with recovery=1', async () => {
        const res = await GET(new Request(`${BASE}?locale=es&token_hash=abc&type=recovery`));
        expect(verifyOtp).toHaveBeenCalledWith({ type: 'recovery', token_hash: 'abc' });
        expect(res.headers.get('location')).toBe('https://lanzate.app/es/reset-password/update?recovery=1');
    });

    it('keeps the English locale and falls back to Spanish for anything else', async () => {
        const en = await GET(new Request(`${BASE}?locale=en&token_hash=abc&type=recovery`));
        expect(en.headers.get('location')).toContain('/en/reset-password/update');
        const other = await GET(new Request(`${BASE}?locale=zz&token_hash=abc&type=recovery`));
        expect(other.headers.get('location')).toContain('/es/reset-password/update');
    });

    it('marks an expired or used link', async () => {
        verifyOtp.mockResolvedValueOnce({ error: { message: 'Token has expired' } });
        const res = await GET(new Request(`${BASE}?locale=es&token_hash=old&type=recovery`));
        expect(res.headers.get('location')).toBe('https://lanzate.app/es/reset-password/update?error=expired');
    });

    it('rejects a missing hash or another type without calling Supabase', async () => {
        const noHash = await GET(new Request(`${BASE}?locale=es&type=recovery`));
        const wrongType = await GET(new Request(`${BASE}?locale=es&token_hash=abc&type=signup`));
        expect(noHash.headers.get('location')).toContain('error=invalid');
        expect(wrongType.headers.get('location')).toContain('error=invalid');
        expect(verifyOtp).not.toHaveBeenCalled();
    });

    it('ignores a next= parameter: it cannot redirect somewhere else', async () => {
        const res = await GET(new Request(`${BASE}?locale=es&token_hash=abc&type=recovery&next=https://evil.com`));
        expect(res.headers.get('location')).toStartWith('https://lanzate.app/es/reset-password/update');
    });
});
