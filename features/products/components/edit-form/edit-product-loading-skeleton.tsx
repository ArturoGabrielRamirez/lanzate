"use client";

import { useTranslations } from "next-intl";

import { DialogDescription, DialogTitle } from "@/features/global/components/dialog/dialog";
import { CREATE_PRODUCT_TOTAL_STEPS, PRODUCT_FORM_STEPS } from "@/features/products/constants";
import { EDIT_PRODUCT_SKELETON_GENERIC_FIELDS } from "@/features/products/constants/create-product-form";
import type { EditProductLoadingSkeletonProps, FieldSkeletonProps } from "@/features/products/types/edit-product-form.types";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";

/**
 * Shown while the product is being fetched, inside the same DialogContent the form then uses (so
 * the dialog does not close and open again when the form takes its place), in the shape of the form: the header
 * (the status badge only on the first step), the four steps of the indicator (a circle and dots on
 * a phone, circles with labels on a wide screen), the fields of the first step and Back / Next. When one section is edited there is no indicator, and the footer is
 * Cancel / Save, as in the real form. The images section draws its grid (a photo and the upload
 * zone); Options and Configurations share a short set of fields.
 */
export function EditProductLoadingSkeleton({ section }: EditProductLoadingSkeletonProps) {
  const t = useTranslations();
  const step = section ?? PRODUCT_FORM_STEPS.BASIC_INFO;
  const isBasicInfo = step === PRODUCT_FORM_STEPS.BASIC_INFO;
  const stepKey = String(step) as "1" | "2" | "3" | "4";

  return (
    <>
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
        <div className="flex items-center justify-center gap-3 px-3 py-4 md:items-start md:gap-6">
          {Array.from({ length: CREATE_PRODUCT_TOTAL_STEPS }).map((_, index) => (
            <div key={index} className="flex flex-col items-center gap-1.5">
              {/* As the real indicator: on a phone the current step is a circle and the rest are dots, with no labels */}
              <Skeleton
                data-slot="step-circle"
                className={`${index === 0 ? "size-8" : "size-3"} rounded-full md:size-10`}
              />
              <Skeleton className="hidden h-3 w-14 sm:block" />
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
        ) : step === PRODUCT_FORM_STEPS.MEDIA ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Skeleton className="aspect-square w-full rounded-lg" />
            <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border">
              <Skeleton className="size-8 rounded-md" />
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-3 w-36" />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {Array.from({ length: EDIT_PRODUCT_SKELETON_GENERIC_FIELDS }).map((_, index) => (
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
    </>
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
