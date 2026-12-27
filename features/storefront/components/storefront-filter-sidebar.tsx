'use client';

/**
 * Storefront Filter Sidebar
 *
 * Renders the dynamic attribute-facet groups computed by
 * getProductFacetsAction — one collapsible section per group, each with its
 * checkbox-semantics StorefrontFacetOption list. Facet groups/values are
 * entirely data-driven (no hardcoded Category schema — see
 * get-product-facets.data.ts); an empty `facets` array just renders nothing.
 */

import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { StorefrontFacetOption } from '@/features/storefront/components/storefront-facet-option';
import { StorefrontCollapsible, StorefrontCollapsibleContent, StorefrontCollapsibleTrigger } from '@/features/storefront/components/ui/storefront-collapsible';
import type { StorefrontFilterSidebarProps } from '@/features/storefront/types/storefront.types';

export function StorefrontFilterSidebar({
    facets,
    selected,
    onToggle,
    className,
}: StorefrontFilterSidebarProps) {
    const t = useTranslations('storefront.filters');

    if (facets.length === 0) return null;

    return (
        <div className={className}>
            <h2 className="mb-3 text-sm font-semibold" style={{ color: 'var(--sf-text)' }}>
                {t('title')}
            </h2>
            <div className="space-y-4">
                {facets.map((group) => {
                    const selectedValues = selected.find((s) => s.definitionId === group.definitionId)?.values ?? [];
                    return (
                        <StorefrontCollapsible key={group.definitionId} defaultOpen>
                            <StorefrontCollapsibleTrigger className="flex w-full items-center justify-between py-1.5 text-sm font-medium group" style={{ color: 'var(--sf-text)' }}>
                                {group.name}
                                <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
                            </StorefrontCollapsibleTrigger>
                            <StorefrontCollapsibleContent>
                                <div role="group" aria-label={group.name} className="flex flex-col gap-1.5 pt-1.5 pb-2">
                                    {group.values.map((v) => (
                                        <StorefrontFacetOption
                                            key={v.value}
                                            value={v.value}
                                            count={v.count}
                                            type={group.type}
                                            selected={selectedValues.includes(v.value)}
                                            onClick={() => onToggle(group.definitionId, v.value)}
                                        />
                                    ))}
                                </div>
                            </StorefrontCollapsibleContent>
                        </StorefrontCollapsible>
                    );
                })}
            </div>
        </div>
    );
}
