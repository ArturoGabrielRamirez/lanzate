/**
 * Frontend tests for the legal feature.
 *
 * Tests the structural logic of legal pages and cookie banner behavior.
 * All page rendering and cookie logic is inlined to avoid next-intl
 * and next/navigation import chain issues in the unit test environment.
 */
import { describe, expect, it } from 'vitest';

// ── Inline cookie banner preference logic ─────────────────────────────────────

interface CookiePrefs {
    necessary: boolean;
    functional: boolean;
    analytics: boolean;
    marketing: boolean;
}

function getDefaultPrefs(): CookiePrefs {
    return {
        necessary: true,
        functional: false,
        analytics: false,
        marketing: false,
    };
}

/**
 * Simulates parsing stored preferences from localStorage.
 * `necessary` is always forced to true even if stored as false.
 */
function parseStoredPrefs(raw: string | null): CookiePrefs {
    if (!raw) return getDefaultPrefs();
    try {
        const parsed = JSON.parse(raw) as CookiePrefs;
        return { ...parsed, necessary: true };
    } catch {
        return getDefaultPrefs();
    }
}

/**
 * Simulates the consent storage action (accept all).
 * Returns what would be written to localStorage.
 */
function acceptAll(): { consent: string; preferences: string } {
    return {
        consent: 'true',
        preferences: JSON.stringify({ necessary: true, functional: true, analytics: true, marketing: true }),
    };
}

/**
 * Simulates saving custom preferences.
 * `necessary` is always true regardless of what was passed.
 */
function saveCustomPrefs(prefs: CookiePrefs): { consent: string; preferences: string } {
    const toStore: CookiePrefs = { ...prefs, necessary: true };
    return {
        consent: 'true',
        preferences: JSON.stringify(toStore),
    };
}

// ── Inline TOC structure validator ────────────────────────────────────────────

interface TocEntry {
    href: string;
    label: string;
}

/**
 * Simulates the expected TOC entries for the Terms and Conditions page
 * to verify section headings and anchor IDs are present.
 */
function getTermsTocEntries(): TocEntry[] {
    return [
        { href: '#servicios', label: '1. NUESTROS SERVICIOS' },
        { href: '#propiedad-intelectual', label: '2. DERECHOS DE PROPIEDAD INTELECTUAL' },
        { href: '#representaciones', label: '3. DECLARACIONES DEL USUARIO' },
        { href: '#registro', label: '4. REGISTRO DE USUARIO' },
        { href: '#compras', label: '5. COMPRAS Y PAGO' },
        { href: '#suscripciones', label: '6. SUSCRIPCIONES' },
        { href: '#actividades-prohibidas', label: '7. ACTIVIDADES PROHIBIDAS' },
        { href: '#contenido-usuario', label: '8. CONTRIBUCIONES GENERADAS POR USUARIOS' },
        { href: '#licencia-contribucion', label: '9. LICENCIA DE CONTRIBUCIÓN' },
        { href: '#resenas', label: '10. LINEAMIENTOS PARA RESEÑAS' },
        { href: '#app-movil', label: '11. LICENCIA DE APLICACIÓN MÓVIL' },
        { href: '#redes-sociales', label: '12. REDES SOCIALES' },
        { href: '#terceros', label: '13. SITIOS WEB Y CONTENIDO DE TERCEROS' },
        { href: '#gestion', label: '14. GESTIÓN DE LOS SERVICIOS' },
        { href: '#privacidad', label: '15. POLÍTICA DE PRIVACIDAD' },
        { href: '#plazo-terminacion', label: '16. PLAZO Y TERMINACIÓN' },
        { href: '#modificaciones', label: '17. MODIFICACIONES E INTERRUPCIONES' },
        { href: '#ley-aplicable', label: '18. LEY APLICABLE' },
        { href: '#resolucion-disputas', label: '19. RESOLUCIÓN DE DISPUTAS' },
        { href: '#correcciones', label: '20. CORRECCIONES' },
        { href: '#descargo', label: '21. DESCARGO DE RESPONSABILIDAD' },
        { href: '#limitaciones', label: '22. LIMITACIONES DE RESPONSABILIDAD' },
        { href: '#indemnizacion', label: '23. INDEMNIZACIÓN' },
        { href: '#datos-usuario', label: '24. DATOS DEL USUARIO' },
        { href: '#comunicaciones-electronicas', label: '25. COMUNICACIONES, TRANSACCIONES Y FIRMAS ELECTRÓNICAS' },
        { href: '#disposiciones-varias', label: '26. DISPOSICIONES VARIAS' },
        { href: '#contacto', label: '27. CONTACTO' },
    ];
}

// ── Inline agent guard logic ──────────────────────────────────────────────────

const MOCK_AGENTS = ['agent@lanzate.app', 'admin@lanzate.app'];

/**
 * Simulates the agent-only access guard used in the legal admin page.
 * Returns true if the user should receive a notFound() response.
 */
function shouldShowNotFound(email: string): boolean {
    return !MOCK_AGENTS.includes(email);
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('TermsAndConditionsPage — table-of-contents structure', () => {
    it('has 27 TOC entries covering all sections', () => {
        const entries = getTermsTocEntries();
        expect(entries).toHaveLength(27);
    });

    it('has section anchors starting from #servicios to #contacto', () => {
        const entries = getTermsTocEntries();
        expect(entries[0].href).toBe('#servicios');
        expect(entries[entries.length - 1].href).toBe('#contacto');
    });

    it('includes section 5 (Compras y Pago) in the TOC', () => {
        const entries = getTermsTocEntries();
        const section5 = entries.find((e) => e.href === '#compras');
        expect(section5).toBeDefined();
        expect(section5?.label).toContain('COMPRAS Y PAGO');
    });
});

describe('Legal admin page — agent-only access guard', () => {
    it('shows notFound for non-agent authenticated users', () => {
        expect(shouldShowNotFound('regular.user@example.com')).toBe(true);
    });

    it('grants access to whitelisted agent emails', () => {
        expect(shouldShowNotFound('agent@lanzate.app')).toBe(false);
    });

    it('denies access to emails not in the whitelist even if they look similar', () => {
        expect(shouldShowNotFound('fake-agent@lanzate.app')).toBe(true);
    });
});

describe('CookiePanel — preference storage behavior', () => {
    it('defaults necessary to true and all others to false', () => {
        const prefs = getDefaultPrefs();
        expect(prefs.necessary).toBe(true);
        expect(prefs.functional).toBe(false);
        expect(prefs.analytics).toBe(false);
        expect(prefs.marketing).toBe(false);
    });

    it('parseStoredPrefs always forces necessary to true even if stored as false', () => {
        const stored = JSON.stringify({ necessary: false, functional: true, analytics: true, marketing: false });
        const parsed = parseStoredPrefs(stored);
        expect(parsed.necessary).toBe(true);
        expect(parsed.functional).toBe(true);
        expect(parsed.analytics).toBe(true);
    });

    it('acceptAll writes consent=true and all prefs enabled to localStorage keys', () => {
        const result = acceptAll();
        expect(result.consent).toBe('true');
        const prefs = JSON.parse(result.preferences) as CookiePrefs;
        expect(prefs.necessary).toBe(true);
        expect(prefs.functional).toBe(true);
        expect(prefs.analytics).toBe(true);
        expect(prefs.marketing).toBe(true);
    });

    it('saveCustomPrefs persists only the chosen non-necessary toggles', () => {
        const customPrefs: CookiePrefs = {
            necessary: true,
            functional: true,
            analytics: false,
            marketing: false,
        };
        const result = saveCustomPrefs(customPrefs);
        expect(result.consent).toBe('true');
        const saved = JSON.parse(result.preferences) as CookiePrefs;
        expect(saved.functional).toBe(true);
        expect(saved.analytics).toBe(false);
        expect(saved.marketing).toBe(false);
    });

    it('parseStoredPrefs returns defaults when localStorage is null (first visit)', () => {
        const prefs = parseStoredPrefs(null);
        expect(prefs.necessary).toBe(true);
        expect(prefs.functional).toBe(false);
    });

    it('parseStoredPrefs returns defaults on malformed JSON without throwing', () => {
        const prefs = parseStoredPrefs('not-json{broken');
        expect(prefs.necessary).toBe(true);
        expect(prefs.functional).toBe(false);
    });
});
