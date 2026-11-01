"use client";

import { useTranslations } from "next-intl";

import { DialogContent, DialogDescription, DialogTitle } from "@/features/global/components/dialog/dialog";
import { CREATE_PRODUCT_TOTAL_STEPS, PRODUCT_FORM_STEPS } from "@/features/products/constants";
import type { EditProductLoadingSkeletonProps, FieldSkeletonProps } from "@/features/products/types/edit-product-form.types";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

/**
 * Shown while the product is being fetched, in the shape of the form that replaces it: the header
 * (the status badge only on the first step), the four steps of the indicator, the fields of the
 * first step and Back / Next. When one section is edited there is no indicator, and the footer is
 * Cancel / Save, as in the real form.
 */
export function EditProductLoadingSkeleton({ section }: EditProductLoadingSkeletonProps) {
  const t = useTranslations();
  const step = section ?? PRODUCT_FORM_STEPS.BASIC_INFO;
  const isBasicInfo = step === PRODUCT_FORM_STEPS.BASIC_INFO;
  const stepKey = String(step) as "1" | "2" | "3" | "4";

  return (
    <DialogContent size="xl" className="overflow-hidden">
      <DialogTitle className="sr-only">{t(`products.edit.dialogHeader.${stepKey}.title`)}</DialogTitle>
      <DialogDescription className="sr-only">{t(`products.edit.dialogHeader.${stepKey}.subtitle`)}</DialogDescription>

      <div className="flex flex-col items-center gap-2 px-3 pt-6 pb-2 sm:items-start">
        <div className="flex items-center gap-3">
          <Skeleton className="h-6 w-48" />
          {isBasicInfo && <Skeleton className="h-5 w-16" />}
        </div>
        <Skeleton className="h-4 w-64" />
      </div>

      {section === undefined && (
        <div className="flex items-start justify-center gap-6 px-3 py-4">
          {Array.from({ length: CREATE_PRODUCT_TOTAL_STEPS }).map((_, index) => (
            <div key={index} className="flex flex-col items-center gap-1.5">
              <Skeleton className="size-8 rounded-full" />
              <Skeleton className="h-3 w-14" />
            </div>
          ))}
        </div>
      )}

      <div className="flex-1 space-y-5 px-3 py-4">
        {isBasicInfo ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldSkeleton labelWidth="w-32" />
              <FieldSkeleton labelWidth="w-40" />
            </div>
            <FieldSkeleton labelWidth="w-24" controlHeight="h-24" />
            <FieldSkeleton labelWidth="w-16" />
            <Skeleton className="h-12 w-full" />
          </>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <FieldSkeleton key={index} labelWidth="w-24" />
            ))}
          </div>
        )}
      </div>

      {section === undefined ? (
        <div className="flex items-center justify-between px-3 pb-6 pt-2">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-28" />
        </div>
      ) : (
        <div className="flex items-center justify-end gap-2 border-t border-border px-3 py-3">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-32" />
        </div>
      )}
    </DialogContent>
  );
}

function FieldSkeleton({ labelWidth, controlHeight = "h-10" }: FieldSkeletonProps) {
  return (
    <div className="space-y-2">
      <Skeleton className={`h-4 ${labelWidth}`} />
      <Skeleton className={`${controlHeight} w-full`} />
    </div>
  );
}
