'use client';

/**
 * Storefront Facet Option
 *
 * One checkbox-semantics swatch/thumbnail/pill within a filter-sidebar
 * facet group. Visually mirrors StorefrontVariantOption
 * (storefront-variant-selector.tsx) — same AttributeType-driven rendering
 * (COLOR swatch, IMAGE thumbnail, TEXT/NUMBER pill) — but copied rather than
 * imported: that component is a single-select radiogroup option for picking
 * a product variant, this one is a multi-select checkbox with a trailing
 * product count, and overloading one component with both roles via a prop
 * flag would make neither reading easier.
 */

import Image from 'next/image';

import type { StorefrontFacetOptionProps } from '@/features/storefront/types/storefront.types';

const BORDER = 'color-mix(in srgb, var(--sf-text) 18%, transparent)';

export function StorefrontFacetOption({ value, count, selected, type = 'TEXT', onClick }: StorefrontFacetOptionProps) {
    const selectedRing = selected ? { boxShadow: '0 0 0 2px var(--sf-bg), 0 0 0 4px var(--sf-primary)' } : undefined;

    const sharedProps = {
        type: 'button' as const,
        role: 'checkbox' as const,
        'aria-checked': selected,
        onClick,
        className: 'transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95',
        style: { outlineColor: 'var(--sf-primary)' },
    };

    if (type === 'COLOR') {
        return (
            <button {...sharedProps} title={`${value} (${count})`} className="flex items-center gap-2">
                <span
                    className={`${sharedProps.className} h-6 w-6 rounded-full border-2`}
                    style={{
                        ...sharedProps.style,
                        backgroundColor: value,
                        borderColor: selected ? 'var(--sf-primary)' : BORDER,
                        ...selectedRing,
                    }}
                />
                <span className="text-sm" style={{ color: 'var(--sf-text)' }}>{value}</span>
                <span className="text-xs" style={{ color: 'color-mix(in srgb, var(--sf-text) 55%, transparent)' }}>({count})</span>
            </button>
        );
    }

    if (type === 'IMAGE') {
        return (
            <button {...sharedProps} className="flex items-center gap-2">
                <span
                    className={`${sharedProps.className} relative h-8 w-8 overflow-hidden border-2 p-0.5`}
                    style={{ ...sharedProps.style, borderColor: selected ? 'var(--sf-primary)' : BORDER, borderRadius: 'var(--sf-radius)', ...selectedRing }}
                >
                    <Image src={value} alt="" fill sizes="32px" className="object-cover" />
                </span>
                <span className="text-sm" style={{ color: 'var(--sf-text)' }}>{value}</span>
                <span className="text-xs" style={{ color: 'color-mix(in srgb, var(--sf-text) 55%, transparent)' }}>({count})</span>
            </button>
        );
    }

    return (
        <button
            {...sharedProps}
            className={`${sharedProps.className} flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm`}
            style={{
                ...sharedProps.style,
                backgroundColor: selected ? 'color-mix(in srgb, var(--sf-primary) 12%, transparent)' : 'transparent',
                color: 'var(--sf-text)',
            }}
        >
            <span className="flex items-center gap-2">
                <span
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                    style={{
                        borderColor: selected ? 'var(--sf-primary)' : BORDER,
                        backgroundColor: selected ? 'var(--sf-primary)' : 'transparent',
                    }}
                >
                    {selected && (
                        <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="#ffffff" strokeWidth={2}>
                            <path d="M3 8l3.5 3.5L13 5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    )}
                </span>
                {value}
            </span>
            <span className="text-xs" style={{ color: 'color-mix(in srgb, var(--sf-text) 55%, transparent)' }}>{count}</span>
        </button>
    );
}
