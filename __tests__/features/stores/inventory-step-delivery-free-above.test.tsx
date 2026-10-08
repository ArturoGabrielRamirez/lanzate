/**
 * InventoryStep — deliveryFreeAbove visibility tests (Task Group 3.1)
 *
 * Tests:
 *   1. deliveryFreeAbove input is visible when supportsDelivery is true
 *   2. deliveryFreeAbove input is NOT visible when supportsDelivery is false
 */
import { render, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, mock } from 'bun:test';

import type { CreateBranchFormState } from '@/features/stores/types/create-branch-form.types';

// ── Translation mock ───────────────────────────────────────────────────────────
mock.module('next-intl', () => ({
    useTranslations: () => (key: string) => key,
}));

// ── Multi-step form hook (no-op) ───────────────────────────────────────────────
mock.module('@/features/global/multi-step-form/hooks', () => ({
    useFormStepSync: () => undefined,
}));

// ── CreateBranch context (in-memory store) ─────────────────────────────────────
type Values = CreateBranchFormState;

let mockState: Values;

mock.module(
    '@/features/stores/components/create-branch-form/create-branch-provider',
    () => ({
        useCreateBranchContext: () => ({
            values: mockState,
            setValues: (patch: Partial<Values>) => {
                mockState = { ...mockState, ...patch } as Values;
            },
            setStepValid: () => { /* noop */ },
        }),
    }),
);

// Imports must come AFTER mock.module calls
import { InventoryStep } from '@/features/stores/components/create-branch-form/steps/inventory-step';

// ── Base state fixture ─────────────────────────────────────────────────────────
const baseState: Values = {
    basicInfo: { name: '', isMain: false },
    contact: { phone: '', email: '' },
    address: { address: '' },
    fulfillment: {
        supportsDelivery: true,
        supportsPickup: true,
        deliveryFlatRate: null,
        deliveryFreeAbove: null,
    },
    openingHours: {
        isOpen24Hours: false,
        schedules: [],
    },
    paymentMethods: [],
};

afterEach(() => {
    cleanup();
});

// ── Test 1: input is visible when supportsDelivery is true ─────────────────────
describe('InventoryStep — deliveryFreeAbove visibility', () => {
    it('renders the deliveryFreeAbove input when supportsDelivery is true', () => {
        mockState = {
            ...baseState,
            fulfillment: { ...baseState.fulfillment, supportsDelivery: true },
        };

        const { getByTestId } = render(<InventoryStep />);

        expect(getByTestId('delivery-free-above-input')).toBeDefined();
    });

    // ── Test 2: input is absent when supportsDelivery is false ────────────────
    it('does not render the deliveryFreeAbove input when supportsDelivery is false', () => {
        mockState = {
            ...baseState,
            fulfillment: { ...baseState.fulfillment, supportsDelivery: false },
        };

        const { queryByTestId } = render(<InventoryStep />);

        expect(queryByTestId('delivery-free-above-input')).toBeNull();
    });
});
