'use client';

/**
 * Storefront Variant Selector
 *
 * Public, theme-aware equivalent of the admin's `VariantSelector`
 * (`features/products/components/variant-selector.tsx`) — that one is
 * correct for the dashboard (uses the app's global --primary) but would
 * ignore a store's own theme if reused as-is on the public storefront.
 * This one is styled with the store's `--sf-*` tokens instead.
 *
 * Reuses the grouping/matching logic already written (and previously
 * unused) in `group-variants-by-attributes.ts` rather than duplicating it.
 */

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useCallback, useMemo, useState } from 'react';

import { LOW_STOCK_DEFAULT_THRESHOLD } from '@/features/products/constants';
import { buildSelectedAttributesFromVariant, findVariantByAttributes, groupVariantsByAttributes } from '@/features/products/utils/group-variants-by-attributes';
import type { StorefrontVariantOptionProps, StorefrontVariantSelectorProps } from '@/features/storefront/types/storefront.types';

const BORDER = 'color-mix(in srgb, var(--sf-text) 18%, transparent)';

function StorefrontVariantOption({ value, selected, disabled = false, type = 'TEXT', onClick }: StorefrontVariantOptionProps) {
    const selectedRing = selected ? { boxShadow: '0 0 0 2px var(--sf-bg), 0 0 0 4px var(--sf-primary)' } : undefined;

    // aria-disabled (not the native `disabled` attribute) keeps unavailable
    // combinations reachable by keyboard so a shopper can tab onto them and
    // learn they exist but aren't available, instead of them vanishing from
    // the tab order entirely.
    const sharedProps = {
        type: 'button' as const,
        role: 'radio' as const,
        'aria-checked': selected,
        'aria-disabled': disabled || undefined,
        onClick: disabled ? undefined : onClick,
        className: 'transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95',
        style: { outlineColor: 'var(--sf-primary)', opacity: disabled ? 0.4 : 1 },
    };

    if (type === 'COLOR') {
        return (
            <button
                {...sharedProps}
                title={value}
                className={`${sharedProps.className} h-8 w-8 rounded-full border-2`}
                style={{
                    ...sharedProps.style,
                    backgroundColor: value,
                    borderColor: selected ? 'var(--sf-primary)' : BORDER,
                    ...selectedRing,
                }}
            />
        );
    }

    if (type === 'IMAGE') {
        return (
            <button
                {...sharedProps}
                className={`${sharedProps.className} relative h-12 w-12 overflow-hidden border-2 p-0.5`}
                style={{ ...sharedProps.style, borderColor: selected ? 'var(--sf-primary)' : BORDER, borderRadius: 'var(--sf-radius)', ...selectedRing }}
            >
                <Image src={value} alt="" fill sizes="48px" className="object-cover" />
            </button>
        );
    }

    return (
        <button
            {...sharedProps}
            className={`${sharedProps.className} px-3 py-2 text-sm font-medium`}
            style={{
                ...sharedProps.style,
                borderRadius: 'var(--sf-radius)',
                border: `1px solid ${selected ? 'var(--sf-primary)' : BORDER}`,
                backgroundColor: selected ? 'var(--sf-primary)' : 'transparent',
                color: selected ? '#ffffff' : 'var(--sf-text)',
            }}
        >
            {value}
        </button>
    );
}

export function StorefrontVariantSelector({ variants, onVariantChange, initialVariantId, className }: StorefrontVariantSelectorProps) {
    const t = useTranslations('storefront.variantSelector');
    const prefersReducedMotion = useReducedMotion();

    const initialVariant = initialVariantId ? variants.find((v) => v.id === initialVariantId) ?? variants[0] : variants[0];

    const [selectedAttributes, setSelectedAttributes] = useState<Record<string, string>>(() =>
        buildSelectedAttributesFromVariant(initialVariant)
    );
    const [selectedVariant, setSelectedVariant] = useState(() => initialVariant);

    const attributeGroups = useMemo(() => groupVariantsByAttributes(variants), [variants]);

    const isCombinationAvailable = useCallback(
        (attributeName: string, attributeValue: string) =>
            findVariantByAttributes(variants, { ...selectedAttributes, [attributeName]: attributeValue }) !== null,
        [variants, selectedAttributes],
    );

    const handleAttributeChange = useCallback(
        (attributeName: string, value: string) => {
            const newSelections = { ...selectedAttributes, [attributeName]: value };
            setSelectedAttributes(newSelections);

            const matchingVariant = findVariantByAttributes(variants, newSelections);
            if (matchingVariant) {
                setSelectedVariant(matchingVariant);
                onVariantChange(matchingVariant);
            }
        },
        [selectedAttributes, variants, onVariantChange],
    );

    const inventoryStatus = useMemo(() => {
        if (!selectedVariant?.inventory || selectedVariant.inventory.length === 0) return null;
        const totalQuantity = selectedVariant.inventory.reduce((sum, inv) => sum + inv.quantity, 0);
        const lowStockThreshold = selectedVariant.inventory[0]?.lowStockThreshold ?? LOW_STOCK_DEFAULT_THRESHOLD;
        return {
            available: totalQuantity > 0,
            quantity: totalQuantity,
            isLowStock: totalQuantity > 0 && totalQuantity <= lowStockThreshold,
        };
    }, [selectedVariant]);

    if (!variants || variants.length === 0) return null;

    if (variants.length === 1) {
        return <input type="hidden" name="variantId" value={variants[0].id} readOnly />;
    }

    return (
        <div className={className}>
            <input type="hidden" name="variantId" value={selectedVariant?.id ?? ''} readOnly />

            <div className="space-y-4">
                {attributeGroups.map((group) => {
                    const labelId = `variant-attr-${group.attributeName}`;
                    return (
                        <div key={group.attributeName}>
                            <span id={labelId} className="mb-2 block text-sm font-medium" style={{ color: 'var(--sf-text)' }}>
                                {group.attributeName}
                            </span>
                            <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-2">
                                {group.values.map((value) => (
                                    <StorefrontVariantOption
                                        key={value}
                                        value={value}
                                        type={group.attributeType}
                                        selected={selectedAttributes[group.attributeName] === value}
                                        disabled={!isCombinationAvailable(group.attributeName, value)}
                                        onClick={() => handleAttributeChange(group.attributeName, value)}
                                    />
                                ))}
                            </div>
                        </div>
                    );
                })}

                {inventoryStatus && (
                    <AnimatePresence mode="wait">
                        <motion.p
                            key={selectedVariant?.id}
                            initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.15 }}
                            className="text-sm"
                            style={{
                                color: !inventoryStatus.available
                                    ? '#dc2626'
                                    : inventoryStatus.isLowStock
                                        ? '#d97706'
                                        : '#16a34a',
                            }}
                        >
                            {!inventoryStatus.available
                                ? t('outOfStock')
                                : inventoryStatus.isLowStock
                                    ? t('lowStock', { quantity: inventoryStatus.quantity })
                                    : t('inStock', { quantity: inventoryStatus.quantity })}
                        </motion.p>
                    </AnimatePresence>
                )}
            </div>
        </div>
    );
}
