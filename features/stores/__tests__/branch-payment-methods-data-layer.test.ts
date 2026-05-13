/**
 * Data layer unit tests for payment-methods-advanced spec.
 *
 * Tests the pure mapping logic for the six new fields added to BranchPaymentMethod:
 * cardBrands, qrImageUrl, posShowCollectionCard, posShowShareButtons, posShowQr, posShowBrands.
 *
 * These tests verify the serialization / deserialization logic without a live database.
 */
import { describe, expect, it } from 'vitest';

// ── Helper that simulates the data-layer mapping applied after a DB read ────────

interface RawDbRecord {
    cardBrands: string | null;
    qrImageUrl: string | null;
    posShowCollectionCard: boolean;
    posShowShareButtons: boolean;
    posShowQr: boolean;
    posShowBrands: boolean;
}

/** Mirrors the select-result mapping in getBranchPaymentMethodsData. */
function mapAdvancedFields(record: RawDbRecord) {
    return {
        cardBrands: JSON.parse(record.cardBrands ?? 'null') ?? null,
        qrImageUrl: record.qrImageUrl ?? null,
        posShowCollectionCard: record.posShowCollectionCard,
        posShowShareButtons: record.posShowShareButtons,
        posShowQr: record.posShowQr,
        posShowBrands: record.posShowBrands,
    };
}

/** Mirrors the createMany data mapping in updateBranchPaymentMethodsData. */
function serializeAdvancedFields(config: {
    cardBrands?: string[] | null;
    qrImageUrl?: string | null;
    posShowCollectionCard: boolean;
    posShowShareButtons: boolean;
    posShowQr: boolean;
    posShowBrands: boolean;
}) {
    return {
        cardBrands: config.cardBrands?.length
            ? JSON.stringify(config.cardBrands)
            : null,
        qrImageUrl: config.qrImageUrl?.trim() || null,
        posShowCollectionCard: config.posShowCollectionCard ?? true,
        posShowShareButtons: config.posShowShareButtons ?? true,
        posShowQr: config.posShowQr ?? true,
        posShowBrands: config.posShowBrands ?? true,
    };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('getBranchPaymentMethodsData — advanced field mapping', () => {
    it('returns null for cardBrands when DB value is null', () => {
        const result = mapAdvancedFields({
            cardBrands: null,
            qrImageUrl: null,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
        });
        expect(result.cardBrands).toBeNull();
    });

    it('parses a JSON cardBrands string back to an array', () => {
        const result = mapAdvancedFields({
            cardBrands: '["VISA","MASTERCARD"]',
            qrImageUrl: null,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
        });
        expect(result.cardBrands).toEqual(['VISA', 'MASTERCARD']);
    });

    it('returns correct defaults for all four boolean pos fields when all are true', () => {
        const result = mapAdvancedFields({
            cardBrands: null,
            qrImageUrl: null,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
        });
        expect(result.posShowCollectionCard).toBe(true);
        expect(result.posShowShareButtons).toBe(true);
        expect(result.posShowQr).toBe(true);
        expect(result.posShowBrands).toBe(true);
    });

    it('returns all six new fields with data from a fully-populated record', () => {
        const result = mapAdvancedFields({
            cardBrands: '["VISA","AMEX","NARANJA"]',
            qrImageUrl: 'https://example.com/qr.png',
            posShowCollectionCard: false,
            posShowShareButtons: true,
            posShowQr: false,
            posShowBrands: true,
        });
        expect(result.cardBrands).toEqual(['VISA', 'AMEX', 'NARANJA']);
        expect(result.qrImageUrl).toBe('https://example.com/qr.png');
        expect(result.posShowCollectionCard).toBe(false);
        expect(result.posShowShareButtons).toBe(true);
        expect(result.posShowQr).toBe(false);
        expect(result.posShowBrands).toBe(true);
    });
});

describe('updateBranchPaymentMethodsData — advanced field serialization', () => {
    it('serializes cardBrands array as a JSON string', () => {
        const result = serializeAdvancedFields({
            cardBrands: ['VISA', 'MASTERCARD'],
            qrImageUrl: null,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
        });
        expect(result.cardBrands).toBe('["VISA","MASTERCARD"]');
    });

    it('serializes null/undefined/empty cardBrands as null', () => {
        const nullResult = serializeAdvancedFields({
            cardBrands: null,
            qrImageUrl: null,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
        });
        const emptyResult = serializeAdvancedFields({
            cardBrands: [],
            qrImageUrl: null,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
        });
        expect(nullResult.cardBrands).toBeNull();
        expect(emptyResult.cardBrands).toBeNull();
    });

    it('preserves all four boolean pos fields when written', () => {
        const result = serializeAdvancedFields({
            cardBrands: null,
            qrImageUrl: null,
            posShowCollectionCard: false,
            posShowShareButtons: false,
            posShowQr: false,
            posShowBrands: false,
        });
        expect(result.posShowCollectionCard).toBe(false);
        expect(result.posShowShareButtons).toBe(false);
        expect(result.posShowQr).toBe(false);
        expect(result.posShowBrands).toBe(false);
    });

    it('round-trips cardBrands: serialize then parse returns same array', () => {
        const original = ['VISA', 'AMEX'];
        const serialized = serializeAdvancedFields({
            cardBrands: original,
            qrImageUrl: null,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
        });
        const parsed = mapAdvancedFields({
            cardBrands: serialized.cardBrands,
            qrImageUrl: null,
            posShowCollectionCard: true,
            posShowShareButtons: true,
            posShowQr: true,
            posShowBrands: true,
        });
        expect(parsed.cardBrands).toEqual(original);
    });
});
