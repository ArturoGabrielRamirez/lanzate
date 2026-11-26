/**
 * Messages: Spanish and English stay in step
 *
 * Both files must have the same keys, and each key the same variables ({name}, {count, plural, ...}):
 * a key missing in one language shows the raw key (or throws) for those users, and a variable that
 * one language leaves out is a FORMATTING_ERROR at render time. The permission labels of the
 * employee dialogs live in the messages (one key per permission), so every permission of the
 * constants must have its text in both languages.
 */

import { describe, expect, it } from 'bun:test';

import { PERMISSION_KEYS } from '@/features/employees/constants';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

function flatten(value: unknown, prefix = '', out: Record<string, string> = {}): Record<string, string> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) flatten(child, prefix ? `${prefix}.${key}` : key, out);
  } else {
    out[prefix] = String(value);
  }
  return out;
}

/** The variables a message uses: "{name}" and "{count, plural, ...}" give name and count (not the plural's own words). */
function variablesOf(message: string): string[] {
  const names = new Set<string>();
  let depth = 0;
  let current = '';
  let captured = false; // the variable of a top-level group is the text before its first "," or its first nested "{"
  for (const char of message) {
    if (char === '{') {
      if (depth === 1 && !captured) {
        names.add(current.split(',')[0].trim());
        captured = true;
      }
      depth += 1;
      if (depth === 1) {
        current = '';
        captured = false;
      }
    } else if (char === '}') {
      if (depth === 1 && !captured) names.add(current.split(',')[0].trim());
      depth -= 1;
      if (depth === 0) {
        current = '';
        captured = false;
      }
    } else if (depth === 1) {
      current += char;
    }
  }
  return [...names].filter(Boolean).sort();
}

const esFlat = flatten(es);
const enFlat = flatten(en);

describe('messages es / en', () => {
  it('have the same keys', () => {
    const onlyEs = Object.keys(esFlat).filter((key) => !(key in enFlat));
    const onlyEn = Object.keys(enFlat).filter((key) => !(key in esFlat));
    expect({ onlyEs, onlyEn }).toEqual({ onlyEs: [], onlyEn: [] });
  });

  it('use the same variables in every key', () => {
    const different = Object.keys(esFlat)
      .filter((key) => key in enFlat)
      .filter((key) => variablesOf(esFlat[key]).join('|') !== variablesOf(enFlat[key]).join('|'))
      .map((key) => `${key}: es [${variablesOf(esFlat[key])}] en [${variablesOf(enFlat[key])}]`);
    expect(different).toEqual([]);
  });

  it('have no empty text', () => {
    const empty = Object.keys(esFlat).filter((key) => key in enFlat && esFlat[key] !== '' && enFlat[key] === '');
    expect(empty).toEqual([]);
  });
});

describe('employee permission labels', () => {
  it('every permission has its text in both languages', () => {
    const missing = PERMISSION_KEYS.filter(
      (key) => !esFlat[`store.employees.permissions.${key}`] || !enFlat[`store.employees.permissions.${key}`],
    );
    expect(missing).toEqual([]);
  });
});

describe('variablesOf', () => {
  it('reads plain and plural variables', () => {
    expect(variablesOf('Hola {name}')).toEqual(['name']);
    expect(variablesOf('{count, plural, one {# venta} other {# ventas}} de {store}')).toEqual(['count', 'store']);
    expect(variablesOf('Sin variables')).toEqual([]);
  });
});
