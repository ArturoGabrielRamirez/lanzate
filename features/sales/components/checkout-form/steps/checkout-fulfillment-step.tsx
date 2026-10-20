"use client"

import { MapPin, Package, Truck } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useMemo, useTransition } from 'react'
import { useState } from 'react'

import { SelectField } from '@/features/global/components/form/select-field'
import { useStepValidation } from '@/features/global/multi-step-form/hooks'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { useSelectedBranch } from '@/features/sales/hooks/use-selected-branch'
import { useSelectedStore } from '@/features/sales/hooks/use-selected-store'
import type { CheckoutFulfillmentStepProps } from '@/features/sales/types/checkout-form.types'
import type { PosBranch } from '@/features/sales/types/pos.types'
import { resolveBranchFulfillmentOptions } from '@/features/sales/utils/resolve-branch-fulfillment-options'
import { Input } from '@/features/shadcn/components/ui/input'
import { Label } from '@/features/shadcn/components/ui/label'
import { cn } from '@/features/shadcn/utils/cn'
import { getStoreBranchesAction } from '@/features/stores/actions/get-store-branches.action'

/** Radix Select cannot hold an empty value, so "same branch" is a sentinel mapped to '' */
const SAME_BRANCH_VALUE = '__same_branch__'

export function CheckoutFulfillmentStep({ storeId }: CheckoutFulfillmentStepProps) {
  const t = useTranslations('store.sales.pos.checkout')
  const { values, setValues, setStepValid } = usePosCheckoutContext()
  const { selectedBranch } = useSelectedBranch()
  const { selectedStore } = useSelectedStore()
  const [branches, setBranches] = useState<PosBranch[]>([])
  const [, startTransition] = useTransition()

  useEffect(() => {
    if (!storeId) return
    startTransition(async () => {
      const result = await getStoreBranchesAction(storeId)
      if (!result.hasError && result.payload) {
        setBranches(
          result.payload.map((b) => ({
            id: b.id,
            name: b.name,
            isMain: b.isMain,
            supportsDelivery: b.supportsDelivery,
            supportsPickup: b.supportsPickup,
          }))
        )
      }
    })
  }, [storeId])

  const fulfillmentOptions = resolveBranchFulfillmentOptions(
    selectedBranch,
    selectedStore?.defaultFulfillmentType,
    values.fulfillmentType
  )
  const isDelivery = fulfillmentOptions.resolvedFulfillmentType === 'DELIVERY'
  const addr = values.deliveryAddress

  const isStepValid = useMemo(() => {
    if (!isDelivery) return true
    return !!(addr.street.trim() && addr.city.trim() && addr.country.trim())
  }, [isDelivery, addr.street, addr.city, addr.country])

  useStepValidation(isStepValid, 3, setStepValid)

  const handleAddrChange = useCallback(
    (field: keyof typeof addr, value: string) => {
      setValues({
        deliveryAddress: { ...values.deliveryAddress, [field]: value },
      })
    },
    [values.deliveryAddress, setValues]
  )

  // Show multiple branches only when there's more than 1 option
  const showPickupBranchSelector = !isDelivery && branches.length > 1

  return (
    <div className="space-y-5 p-1">
      {/* Fulfillment type toggle */}
      <div className="space-y-2">
        <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide font-mono">
          {t('fulfillment.type')}
        </Label>
        <div className="grid grid-cols-2 gap-2">
          {(['PICKUP', 'DELIVERY'] as const).map((type) => {
            if (!fulfillmentOptions.allowedModes.includes(type)) {
              return null
            }

            const isActive = fulfillmentOptions.resolvedFulfillmentType === type
            const Icon = type === 'PICKUP' ? Package : Truck
            return (
              <button
                key={type}
                type="button"
                onClick={() => setValues({ fulfillmentType: type })}
                className={cn(
                  'flex items-center gap-3 rounded-lg border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border hover:border-muted-foreground/40 hover:bg-muted/40'
                )}
              >
                <Icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-primary' : 'text-muted-foreground')} />
                <span className={cn('text-sm font-medium', isActive ? 'text-primary' : '')}>
                  {t(`fulfillment.${type === 'PICKUP' ? 'pickup' : 'delivery'}`)}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Scheduled datetime (both modes) */}
      <div className="space-y-1.5">
        <Label htmlFor="scheduledFor" className="text-sm">
          {t('fulfillment.scheduledFor')}
          <span className="ml-1 text-xs text-muted-foreground">({t('fulfillment.optional')})</span>
        </Label>
        <Input
          id="scheduledFor"
          type="datetime-local"
          value={values.scheduledFor}
          onChange={(e) => setValues({ scheduledFor: e.target.value })}
          className="text-sm"
        />
      </div>

      {/* Pickup branch (when multiple branches) */}
      {showPickupBranchSelector && (
        <div className="space-y-1.5">
          <Label className="text-sm">
            <MapPin className="mr-1 inline-block h-3.5 w-3.5" />
            {t('fulfillment.pickupBranch')}
          </Label>
          <SelectField
            hideLabel
            label={t('fulfillment.pickupBranch')}
            value={values.pickupBranchId || SAME_BRANCH_VALUE}
            onChange={(value) => setValues({ pickupBranchId: value === SAME_BRANCH_VALUE ? '' : value })}
            options={[
              { value: SAME_BRANCH_VALUE, label: t('fulfillment.sameBranch') },
              ...branches.map((b) => ({
                value: b.id,
                label: `${b.name}${b.isMain ? ` (${t('fulfillment.main')})` : ''}`,
              })),
            ]}
          />
        </div>
      )}

      {/* Delivery address (DELIVERY mode only) */}
      {isDelivery && (
        <div className="space-y-3">
          <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide font-mono">
            {t('fulfillment.address.title')}
          </Label>

          <div className="space-y-1.5">
            <Label htmlFor="addrStreet" className="text-sm">
              {t('fulfillment.address.street')}
              <span className="ml-1 text-destructive">*</span>
            </Label>
            <Input
              id="addrStreet"
              placeholder={t('fulfillment.address.streetPlaceholder')}
              value={addr.street}
              onChange={(e) => handleAddrChange('street', e.target.value)}
              className="text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="addrCity" className="text-sm">
                {t('fulfillment.address.city')}
                <span className="ml-1 text-destructive">*</span>
              </Label>
              <Input
                id="addrCity"
                placeholder={t('fulfillment.address.cityPlaceholder')}
                value={addr.city}
                onChange={(e) => handleAddrChange('city', e.target.value)}
                className="text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="addrState" className="text-sm">
                {t('fulfillment.address.state')}
              </Label>
              <Input
                id="addrState"
                placeholder={t('fulfillment.address.statePlaceholder')}
                value={addr.state}
                onChange={(e) => handleAddrChange('state', e.target.value)}
                className="text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="addrZip" className="text-sm">
                {t('fulfillment.address.zipCode')}
              </Label>
              <Input
                id="addrZip"
                placeholder={t('fulfillment.address.zipCodePlaceholder')}
                value={addr.zipCode}
                onChange={(e) => handleAddrChange('zipCode', e.target.value)}
                className="text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="addrCountry" className="text-sm">
                {t('fulfillment.address.country')}
                <span className="ml-1 text-destructive">*</span>
              </Label>
              <Input
                id="addrCountry"
                placeholder={t('fulfillment.address.countryPlaceholder')}
                value={addr.country}
                onChange={(e) => handleAddrChange('country', e.target.value)}
                className="text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="addrNotes" className="text-sm">
              {t('fulfillment.address.notes')}
            </Label>
            <Input
              id="addrNotes"
              placeholder={t('fulfillment.address.notesPlaceholder')}
              value={addr.notes}
              onChange={(e) => handleAddrChange('notes', e.target.value)}
              className="text-sm"
            />
          </div>
        </div>
      )}
    </div>
  )
}
