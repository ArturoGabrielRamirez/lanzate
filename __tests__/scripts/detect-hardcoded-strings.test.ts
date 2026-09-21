/**
 * Tests for detect-hardcoded-strings script logic
 *
 * Verifies the core detection and exclusion heuristics used to identify
 * potentially hardcoded UI strings in TSX/JSX source files.
 * These tests cover the three key behavioral requirements:
 *   1. A plain string literal with a space IS detected.
 *   2. className and data-testid values are NOT detected.
 *   3. URL strings, @/ paths, and import statements are NOT detected.
 */

import { describe, expect, it } from 'bun:test';

import { extractFindings } from '@/scripts/detect-hardcoded-strings';

describe('detect-hardcoded-strings', () => {
  it('detects a plain quoted string literal longer than 3 chars that contains a space', () => {
    const findings = extractFindings(
      '  <Button title="Guardar cambios" />',
      12,
      'features/products/components/product-card.tsx',
    );

    expect(findings.length).toBeGreaterThan(0);
    expect(findings[0].value).toBe('Guardar cambios');
    expect(findings[0].lineNum).toBe(12);
    expect(findings[0].filePath).toBe('features/products/components/product-card.tsx');
  });

  it('does not detect className values or data-testid values', () => {
    // className prop values must never be reported (Tailwind class lists are not UI text)
    const classNameFindings = extractFindings(
      '  <div className="flex items-center gap-4 text-sm font-medium">',
      3,
      'features/test.tsx',
    );
    expect(classNameFindings).toHaveLength(0);

    // data-testid prop values must never be reported (machine identifiers for tests)
    const testIdFindings = extractFindings(
      '  <button data-testid="submit-button" type="submit">',
      4,
      'features/test.tsx',
    );
    expect(testIdFindings).toHaveLength(0);
  });

  it('does not detect URL strings, @/ import paths, or import statement lines', () => {
    // String values that start with https:// are URL paths, not UI text
    const urlFindings = extractFindings(
      "  const endpoint = 'https://api.example.com/v1/data';",
      7,
      'features/test.tsx',
    );
    expect(urlFindings).toHaveLength(0);

    // String values that start with @/ are module alias paths
    const aliasPathFindings = extractFindings(
      "  const iconPath = '@/public/icons/logo.svg';",
      8,
      'features/test.tsx',
    );
    expect(aliasPathFindings).toHaveLength(0);

    // Import statement lines must be skipped entirely
    const importFindings = extractFindings(
      "import { Button } from '@/features/global/components';",
      1,
      'features/test.tsx',
    );
    expect(importFindings).toHaveLength(0);
  });
});
