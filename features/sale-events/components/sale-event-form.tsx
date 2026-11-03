'use client';

/**
 * SaleEventForm Component
 *
 * Shared form body for Create and Edit sale event dialogs.
 * Handles all field state via react-hook-form + Yup.
 * Conditionally renders the product multi-select when scope=SPECIFIC_PRODUCTS;
 * each picked product with several variants can target all of them or only
 * some (point 10). The selection is turned into productIds / variantIds with
 * buildSaleEventTargets.
 *
 * Product search uses useSaleEventProductSearch (debounced, server-side)
 * instead of loading all products upfront.
 */


import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { FormProvider, type Resolver, useForm, useWatch } from 'react-hook-form';

import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { CheckboxField } from '@/features/global/components/form/checkbox-field';
import { InputField } from '@/features/global/components/form/input-field';
import { NumberField } from '@/features/global/components/form/number-field';
import { SelectField } from '@/features/global/components/form/select-field';
import { formatNumber } from '@/features/global/utils/format-currency';
import { getVariantDisplayLabel } from '@/features/product-expiry/utils/get-variant-display-label';
import { SaleEventProductTargetRow } from '@/features/sale-events/components/sale-event-product-target-row';
import {
  DISCOUNT_TYPE_LABELS,
  SCOPE_LABELS,
} from '@/features/sale-events/constants';
import { useSaleEventProductSearch } from '@/features/sale-events/hooks';
import { createSaleEventSchema } from '@/features/sale-events/schemas/sale-event.schema';
import type { CreateSaleEventInput } from '@/features/sale-events/schemas/sale-event.schema';
import type { SaleEventFormProps, SelectedProductDetail } from '@/features/sale-events/types';
import { SaleEventDiscountType, SaleEventScope } from '@/features/sale-events/types';
import { buildSaleEventTargets } from '@/features/sale-events/utils/build-sale-event-targets';
import { Checkbox } from '@/features/shadcn/components/ui/checkbox';
import { Field, FieldError, FieldLabel } from '@/features/shadcn/components/ui/field';
import { Input } from '@/features/shadcn/components/ui/input';
import { Label } from '@/features/shadcn/components/ui/label';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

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
    // Targets are not drafted: the picked products' names and variants are not
    // stored, so a restored draft would carry ids the form can't show.
    const draft = { ...values };
    delete draft.productIds;
    delete draft.variantIds;
    localStorage.setItem(key, JSON.stringify(draft));
  } catch {}
}

function toSelection(product: SelectedProductDetail) {
  return {
    productId: product.id,
    mode: product.variants.length > 1 ? product.mode : ('all' as const),
    selectedVariantIds: product.selectedVariantIds,
    allVariantIds: product.variants.map((v) => v.id),
  };
}

function clearDraft(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

export function SaleEventForm({
  storeId,
  defaultValues,
  initialSelectedProducts = [],
  onSubmit,
  draftKey,
}: SaleEventFormProps) {
  const t = useTranslations('store.saleEvents');
  const [selectedProductDetails, setSelectedProductDetails] = useState<SelectedProductDetail[]>(
    initialSelectedProducts,
  );

  const { query, setQuery, results: productResults, isPending: isSearchPending } =
    useSaleEventProductSearch(storeId);

  const savedDraft = draftKey ? readDraft(draftKey) : null;

  const methods = useForm<CreateSaleEventInput>({
     
    resolver: yupResolver(createSaleEventSchema) as unknown as Resolver<CreateSaleEventInput>,
    defaultValues: {
      name: '',
      discountType: SaleEventDiscountType.PERCENTAGE,
      value: 0,
      combinable: false,
      scope: SaleEventScope.ALL_STORE,
      startAt: undefined,
      endAt: undefined,
      productIds: [],
      variantIds: [],
      ...savedDraft,    // draft fills in (lower priority)
      ...defaultValues, // passed-in values always win (edit mode)
    },
  });

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    formState: { errors },
  } = methods;

  const discountType = useWatch({ control, name: 'discountType' });
  const scope = useWatch({ control, name: 'scope' });
  const value = useWatch({ control, name: 'value' });
  const selectedProductIds = selectedProductDetails.map((p) => p.id);

  const isPercentage = discountType === SaleEventDiscountType.PERCENTAGE;
  const isFixedPrice = discountType === SaleEventDiscountType.FIXED_PRICE;

  const valueLabel = isPercentage ? t('form.valueLabelPct') : t('form.valueLabelFixed');

  // Only percentages chain (D1): switching to a fixed price unticks "combinable"
  useEffect(() => {
    if (!isPercentage) setValue('combinable', false);
  }, [isPercentage, setValue]);

  // "Precio fijo" can't apply to the whole store (D5): if the type changes to
  // fixed price while "toda la tienda" is picked, fall back to specific products
  useEffect(() => {
    if (isFixedPrice && scope === SaleEventScope.ALL_STORE) {
      setValue('scope', SaleEventScope.SPECIFIC_PRODUCTS, { shouldValidate: true });
    }
  }, [isFixedPrice, scope, setValue]);

  // 100% off gives the products away for free — confirmed before submitting (D5)
  const [pendingSubmit, setPendingSubmit] = useState<CreateSaleEventInput | null>(null);
  const isGiveaway = isPercentage && Number(value) === 100;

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

  /** Keeps productIds / variantIds in sync with the picked products and their variant mode. */
  function updateSelection(next: SelectedProductDetail[]) {
    setSelectedProductDetails(next);
    const targets = buildSaleEventTargets(next.map(toSelection));
    setValue('productIds', targets.productIds, { shouldValidate: true });
    setValue('variantIds', targets.variantIds, { shouldValidate: true });
  }

  function handleFormSubmit(data: CreateSaleEventInput) {
    // "Pick variants" with none ticked: the row already shows why
    if (
      data.scope === SaleEventScope.SPECIFIC_PRODUCTS &&
      buildSaleEventTargets(selectedProductDetails.map(toSelection)).productsWithoutVariants.length > 0
    ) {
      setError('productIds', { message: t('form.variantsRequired') });
      return;
    }
    // Giving products away for free is valid (a giveaway, say) but confirmed first (D5)
    if (isGiveaway) {
      setPendingSubmit(data);
      return;
    }
    submitNow(data);
  }

  function submitNow(data: CreateSaleEventInput) {
    if (draftKey) clearDraft(draftKey);
    onSubmit(data);
  }

  /** Map ProductListItem[] to picked-product details (all variants by default) */
  const productOptions: SelectedProductDetail[] = productResults
    .filter((p) => p.status !== 'ARCHIVED')
    .map((p) => {
      const prices = p.variants.map((v) => v.price).filter((pr) => pr > 0);
      return {
        id: p.id,
        name: p.name,
        price: prices.length > 0 ? Math.min(...prices) : undefined,
        variants: p.variants.map((v) => ({ id: v.id, price: v.price, label: getVariantDisplayLabel({ sku: v.sku, attributeValues: v.attributeValues ?? [] }) })),
        mode: 'all',
        selectedVariantIds: [],
      };
    });

  return (
    <FormProvider {...methods}>
    <form
      id="sale-event-form"
      onSubmit={handleSubmit(handleFormSubmit)}
      className="space-y-4 py-2"
    >
      {/* Name */}
      <InputField
        name="name"
        label={t('form.name')}
        placeholder={t('form.namePlaceholder')}
        isRequired
      />

      {/* Discount Type + Value row */}
      <div className="grid grid-cols-2 gap-3">
        <SelectField
          name="discountType"
          label={t('form.discountType')}
          options={Object.entries(DISCOUNT_TYPE_LABELS)
            .filter(([value]) => value !== SaleEventDiscountType.COMBO_PRICE)
            .map(([value, label]) => ({ value, label }))}
          isRequired
        />

        <NumberField
          name="value"
          label={valueLabel}
          isRequired
          prefix={!isPercentage ? '$' : undefined}
          suffix={isPercentage ? '%' : undefined}
          min={isPercentage ? 1 : 0.01}
          max={isPercentage ? 100 : undefined}
          step={1}
          allowDecimals={!isPercentage}
        />
      </div>

      {/* Combinable (D1) */}
      <div className="space-y-1">
        <CheckboxField name="combinable" label={t('form.combinable')} disabled={!isPercentage} />
        <p className="text-xs text-muted-foreground pl-6">
          {isPercentage ? t('form.combinableHelp') : t('form.combinableFixedPrice')}
        </p>
      </div>

      {/* Scope — "toda la tienda" is never offered for a fixed price (D5) */}
      <SelectField
        name="scope"
        label={t('form.scope')}
        options={Object.entries(SCOPE_LABELS)
          .filter(([value]) => value !== SaleEventScope.BUNDLE)
          .filter(([value]) => !(isFixedPrice && value === SaleEventScope.ALL_STORE))
          .map(([value, label]) => ({ value, label }))}
        isRequired
      />

      {/* Product multi-select — only when scope=SPECIFIC_PRODUCTS */}
      {scope === SaleEventScope.SPECIFIC_PRODUCTS && (
        <div className="space-y-1">
          <Label>
            {t('form.productIds')} <span className="text-destructive">*</span>
          </Label>

          {/* Search input — drives the lazy product search hook */}
          <InputField
            label={t('form.productIds')}
            hideLabel
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            placeholder={t('form.productSearchPlaceholder')}
            inputMode="search"
          />

          {/* Persistent selected products — always visible when there are selections */}
          {selectedProductDetails.length > 0 && (
            <div className="rounded-md border bg-muted/30 p-2 space-y-1">
              <p className="text-xs font-medium text-muted-foreground px-1 pb-0.5">
                {t('form.selectedProductsLabel')} ({selectedProductDetails.length})
              </p>
              {selectedProductDetails.map((product) => (
                <SaleEventProductTargetRow
                  key={product.id}
                  product={product}
                  onRemove={() => updateSelection(selectedProductDetails.filter((p) => p.id !== product.id))}
                  onChange={(next) =>
                    updateSelection(selectedProductDetails.map((p) => (p.id === product.id ? next : p)))
                  }
                />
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
                    <Label
                      key={product.id}
                      className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted"
                    >
                      <Checkbox
                        checked={false}
                        onCheckedChange={() => updateSelection([...selectedProductDetails, product])}
                      />
                      <span className="flex-1">{product.name}</span>
                      {product.price !== undefined && (
                        <span className="text-xs text-muted-foreground">
                          ${formatNumber(product.price)}
                        </span>
                      )}
                    </Label>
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

      {/* Dates row — calendar dates, not datetimes (D6): the server anchors
          each one to the start/end of that day in Argentina, never the
          browser's own time zone. */}
      <div className="grid grid-cols-2 gap-3">
        <Field data-invalid={!!errors.startAt}>
          <FieldLabel htmlFor="se-startAt">
            {t('form.startAt')} <span className="text-destructive">*</span>
          </FieldLabel>
          <Input
            id="se-startAt"
            type="date"
            aria-invalid={!!errors.startAt}
            {...register('startAt')}
            defaultValue={defaultValues?.startAt ?? ''}
          />
          <FieldError errors={[errors.startAt]} />
        </Field>

        <Field data-invalid={!!errors.endAt}>
          <FieldLabel htmlFor="se-endAt">{t('form.endAt')}</FieldLabel>
          <Input
            id="se-endAt"
            type="date"
            aria-invalid={!!errors.endAt}
            {...register('endAt')}
            defaultValue={defaultValues?.endAt ?? ''}
          />
          <FieldError errors={[errors.endAt]} />
        </Field>
      </div>
    </form>

    <ConfirmDialog
      open={pendingSubmit !== null}
      onOpenChange={(open) => { if (!open) setPendingSubmit(null); }}
      title={t('form.giveawayConfirmTitle')}
      description={t('form.giveawayConfirmDescription')}
      onConfirm={() => {
        if (pendingSubmit) submitNow(pendingSubmit);
        setPendingSubmit(null);
      }}
    />
    </FormProvider>
  );
}
