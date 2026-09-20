'use client';

/**
 * SaleEventForm Component
 *
 * Shared form body for Create and Edit sale event dialogs.
 * Handles all field state via react-hook-form + Yup.
 * Conditionally renders product multi-select or bundle select
 * based on the selected scope, with lazy loading.
 *
 * Product search uses useSaleEventProductSearch (debounced, server-side)
 * instead of loading all products upfront.
 */

import { useEffect, useRef, useState, useTransition } from 'react';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { type Resolver, useForm, useWatch } from 'react-hook-form';

import { Link } from '@/i18n/navigation';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import { getStoreBundlesForSelectAction } from '@/features/sale-events/actions/get-store-bundles-for-select.action';
import {
  DISCOUNT_TYPE_LABELS,
  SCOPE_LABELS,
} from '@/features/sale-events/constants';
import { useSaleEventProductSearch } from '@/features/sale-events/hooks';
import { createSaleEventSchema } from '@/features/sale-events/schemas/sale-event.schema';
import type { CreateSaleEventInput } from '@/features/sale-events/schemas/sale-event.schema';
import type { BundleSelectItem, SaleEventFormProps, SelectedProductDetail } from '@/features/sale-events/types';
import { SaleEventDiscountType, SaleEventScope } from '@/features/sale-events/types';

/** Format a Date (or string/undefined) to the `datetime-local` input format */
function toDatetimeLocal(date?: Date | string | null): string {
  if (!date) return '';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 16);
}

function readDraft(key: string): Partial<CreateSaleEventInput> | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveDraft(key: string, values: Partial<CreateSaleEventInput>) {
  try {
    localStorage.setItem(key, JSON.stringify(values));
  } catch {}
}

function clearDraft(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

export function SaleEventForm({
  storeId,
  subdomain,
  defaultValues,
  initialSelectedProducts = [],
  onSubmit,
  isPending = false,
  draftKey,
}: SaleEventFormProps) {
  const t = useTranslations('store.saleEvents');
  const [bundles, setBundles] = useState<BundleSelectItem[]>([]);
  const [isFetchingBundles, startBundleTransition] = useTransition();
  const [selectedProductDetails, setSelectedProductDetails] = useState<SelectedProductDetail[]>(
    initialSelectedProducts,
  );

  const { query, setQuery, results: productResults, isPending: isSearchPending } =
    useSaleEventProductSearch(storeId);

  const savedDraft = draftKey ? readDraft(draftKey) : null;

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<CreateSaleEventInput>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: yupResolver(createSaleEventSchema) as unknown as Resolver<CreateSaleEventInput>,
    defaultValues: {
      name: '',
      discountType: SaleEventDiscountType.PERCENTAGE,
      value: 0,
      scope: SaleEventScope.ALL_STORE,
      startAt: undefined,
      endAt: undefined,
      productIds: [],
      bundleId: undefined,
      ...savedDraft,    // draft fills in (lower priority)
      ...defaultValues, // passed-in values always win (edit mode)
    },
  });

  const discountType = useWatch({ control, name: 'discountType' });
  const scope = useWatch({ control, name: 'scope' });
  const selectedProductIds = (useWatch({ control, name: 'productIds' }) ?? []) as string[];
  const selectedBundleId = useWatch({ control, name: 'bundleId' });

  const isPercentage = discountType === SaleEventDiscountType.PERCENTAGE;

  const valueLabel =
    discountType === SaleEventDiscountType.PERCENTAGE
      ? t('form.valueLabelPct')
      : discountType === SaleEventDiscountType.COMBO_PRICE
      ? t('form.valueLabelCombo')
      : t('form.valueLabelFixed');

  // Save draft to localStorage whenever form values change
  const watchedValues = useWatch({ control });
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (!draftKey) return;
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    saveDraft(draftKey, watchedValues as Partial<CreateSaleEventInput>);
  }, [watchedValues, draftKey]);

  // Load bundles lazily when scope becomes BUNDLE
  useEffect(() => {
    if (scope !== SaleEventScope.BUNDLE) return;
    if (bundles.length > 0) return;

    startBundleTransition(async () => {
      const result = await getStoreBundlesForSelectAction(subdomain);
      if (!result.hasError && result.payload) {
        setBundles(result.payload as BundleSelectItem[]);
      }
    });
  }, [scope, subdomain, bundles.length]);

  function toggleProductId(productId: string, detail?: SelectedProductDetail) {
    if (selectedProductIds.includes(productId)) {
      setValue('productIds', selectedProductIds.filter((id) => id !== productId), { shouldValidate: true });
      setSelectedProductDetails((prev) => prev.filter((p) => p.id !== productId));
    } else {
      setValue('productIds', [...selectedProductIds, productId], { shouldValidate: true });
      if (detail) {
        setSelectedProductDetails((prev) => [...prev, detail]);
      }
    }
  }

  function handleFormSubmit(data: CreateSaleEventInput) {
    if (draftKey) clearDraft(draftKey);
    onSubmit(data);
  }

  const selectedBundle = bundles.find((b) => b.id === selectedBundleId);
  const savings =
    selectedBundle?.individualTotal !== undefined
      ? selectedBundle.individualTotal - selectedBundle.price
      : undefined;

  /** Map ProductListItem[] to SelectOption[] inline for the checkbox list */
  const productOptions = productResults
    .filter((p) => p.status !== 'ARCHIVED')
    .map((p) => {
      const prices = p.variants.map((v) => v.price).filter((pr) => pr > 0);
      return {
        id: p.id,
        name: p.name,
        price: prices.length > 0 ? Math.min(...prices) : undefined,
      };
    });

  return (
    <form
      id="sale-event-form"
      onSubmit={handleSubmit(handleFormSubmit)}
      className="space-y-4 py-2"
    >
      {/* Name */}
      <div className="space-y-1">
        <label htmlFor="se-name" className="text-sm font-medium">
          {t('form.name')} <span className="text-destructive">*</span>
        </label>
        <input
          id="se-name"
          type="text"
          {...register('name')}
          placeholder={t('form.namePlaceholder')}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
        {errors.name && (
          <p className="text-xs text-destructive">{errors.name.message}</p>
        )}
      </div>

      {/* Discount Type + Value row */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor="se-discountType" className="text-sm font-medium">
            {t('form.discountType')} <span className="text-destructive">*</span>
          </label>
          <select
            id="se-discountType"
            {...register('discountType')}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {Object.entries(DISCOUNT_TYPE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          {errors.discountType && (
            <p className="text-xs text-destructive">{errors.discountType.message}</p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="se-value" className="text-sm font-medium">
            {valueLabel} <span className="text-destructive">*</span>
          </label>
          <div className="relative">
            {!isPercentage && (
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground pointer-events-none">
                $
              </span>
            )}
            <input
              id="se-value"
              type="number"
              step="0.01"
              min="0"
              max={isPercentage ? 100 : undefined}
              {...register('value', { valueAsNumber: true })}
              className={`w-full rounded-md border bg-background py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring ${isPercentage ? 'pr-7 pl-3' : 'pl-7 pr-3'}`}
            />
            {isPercentage && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground pointer-events-none">
                %
              </span>
            )}
          </div>
          {errors.value && (
            <p className="text-xs text-destructive">{errors.value.message}</p>
          )}
        </div>
      </div>

      {/* Scope */}
      <div className="space-y-1">
        <label htmlFor="se-scope" className="text-sm font-medium">
          {t('form.scope')} <span className="text-destructive">*</span>
        </label>
        <select
          id="se-scope"
          {...register('scope')}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {Object.entries(SCOPE_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        {errors.scope && (
          <p className="text-xs text-destructive">{errors.scope.message}</p>
        )}
      </div>

      {/* Product multi-select — only when scope=SPECIFIC_PRODUCTS */}
      {scope === SaleEventScope.SPECIFIC_PRODUCTS && (
        <div className="space-y-1">
          <label className="text-sm font-medium">
            {t('form.productIds')} <span className="text-destructive">*</span>
          </label>

          {/* Search input — drives the lazy product search hook */}
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Escribí para buscar productos"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />

          {/* Persistent selected products — always visible when there are selections */}
          {selectedProductDetails.length > 0 && (
            <div className="rounded-md border bg-muted/30 p-2 space-y-1">
              <p className="text-xs font-medium text-muted-foreground px-1 pb-0.5">
                {t('form.selectedProductsLabel')} ({selectedProductDetails.length})
              </p>
              {selectedProductDetails.map((product) => (
                <label
                  key={product.id}
                  className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted"
                >
                  <input
                    type="checkbox"
                    checked
                    onChange={() => toggleProductId(product.id)}
                    className="rounded border-border"
                  />
                  <span className="flex-1">{product.name}</span>
                  {product.price !== undefined && (
                    <span className="text-xs text-muted-foreground">
                      ${product.price.toLocaleString('es-AR')}
                    </span>
                  )}
                </label>
              ))}
            </div>
          )}

          {/* Search results — conditional on query state */}
          {query.trim() === '' ? (
            selectedProductDetails.length === 0 && (
              <p className="text-xs text-muted-foreground px-1">
                {t('form.productSearchPlaceholder')}
              </p>
            )
          ) : isSearchPending ? (
            <div className="space-y-2 pt-1">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : (
            <div className="max-h-48 overflow-y-auto rounded-md border bg-background p-2 space-y-1">
              {productOptions.length === 0 ? (
                <p className="text-xs text-muted-foreground px-1 py-2">
                  {t('form.noProductsInStore')}
                </p>
              ) : productOptions.every((p) => selectedProductIds.includes(p.id)) ? (
                <p className="text-xs text-muted-foreground px-1 py-2">
                  {t('form.allResultsSelected')}
                </p>
              ) : (
                productOptions
                  .filter((p) => !selectedProductIds.includes(p.id))
                  .map((product) => (
                    <label
                      key={product.id}
                      className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted"
                    >
                      <input
                        type="checkbox"
                        checked={false}
                        onChange={() => toggleProductId(product.id, { id: product.id, name: product.name, price: product.price })}
                        className="rounded border-border"
                      />
                      <span className="flex-1">{product.name}</span>
                      {product.price !== undefined && (
                        <span className="text-xs text-muted-foreground">
                          ${product.price.toLocaleString('es-AR')}
                        </span>
                      )}
                    </label>
                  ))
              )}
            </div>
          )}

          {errors.productIds && (
            <p className="text-xs text-destructive">
              {(errors.productIds as { message?: string }).message}
            </p>
          )}
        </div>
      )}

      {/* Bundle select — only when scope=BUNDLE */}
      {scope === SaleEventScope.BUNDLE && (
        <div className="space-y-1">
          <label htmlFor="se-bundleId" className="text-sm font-medium">
            {t('form.bundleId')} <span className="text-destructive">*</span>
          </label>
          {isFetchingBundles ? (
            <div className="h-10 animate-pulse rounded-md bg-muted" />
          ) : bundles.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {t('form.noBundles')}{' '}
              <Link
                href={`/stores/${subdomain}/products`}
                className="underline hover:text-foreground transition-colors"
              >
                {t('form.noBundlesLink')}
              </Link>
            </p>
          ) : (
            <>
              <select
                id="se-bundleId"
                {...register('bundleId')}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">{t('form.bundleIdPlaceholder')}</option>
                {bundles.map((bundle) => (
                  <option key={bundle.id} value={bundle.id}>
                    {bundle.name}
                  </option>
                ))}
              </select>
              {selectedBundle && selectedBundle.individualTotal !== undefined && (
                <div className="rounded-md border bg-muted/50 p-3 text-xs space-y-1.5 mt-2">
                  <div className="flex justify-between text-muted-foreground">
                    <span>{t('form.bundleSummaryIndividual')}</span>
                    <span>${selectedBundle.individualTotal.toLocaleString('es-AR')}</span>
                  </div>
                  <div className="flex justify-between font-medium">
                    <span>{t('form.bundleSummaryCombo')}</span>
                    <span>${selectedBundle.price.toLocaleString('es-AR')}</span>
                  </div>
                  {savings !== undefined && savings > 0 && (
                    <div className="flex justify-between text-green-600 dark:text-green-400 font-medium border-t pt-1.5">
                      <span>{t('form.bundleSummarySavings')}</span>
                      <span>-${savings.toLocaleString('es-AR')}</span>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
          {errors.bundleId && (
            <p className="text-xs text-destructive">{errors.bundleId.message}</p>
          )}
        </div>
      )}

      {/* Dates row */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor="se-startAt" className="text-sm font-medium">
            {t('form.startAt')} <span className="text-destructive">*</span>
          </label>
          <input
            id="se-startAt"
            type="datetime-local"
            {...register('startAt', { setValueAs: (v: string) => (v ? new Date(v) : undefined) })}
            defaultValue={toDatetimeLocal(defaultValues?.startAt as Date | undefined)}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
          {errors.startAt && (
            <p className="text-xs text-destructive">{errors.startAt.message}</p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="se-endAt" className="text-sm font-medium">
            {t('form.endAt')}
          </label>
          <input
            id="se-endAt"
            type="datetime-local"
            {...register('endAt', { setValueAs: (v: string) => (v ? new Date(v) : undefined) })}
            defaultValue={toDatetimeLocal(defaultValues?.endAt as Date | undefined)}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
          {errors.endAt && (
            <p className="text-xs text-destructive">{errors.endAt.message}</p>
          )}
        </div>
      </div>
    </form>
  );
}
