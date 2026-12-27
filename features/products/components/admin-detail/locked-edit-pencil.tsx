"use client";

import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";

import { Button } from "@/features/global/components/button/button";
import { PopoverDrawer } from "@/features/global/components/popover-drawer/popover-drawer";
import { EditProductForm } from "@/features/products/components/edit-form/edit-product-form";
import type { LockedEditPencilProps } from "@/features/products/types/locked-edit-pencil.types";

/**
 * A grey pencil where a value cannot be edited from the table: instead of no pencil at all, it
 * says why, and when there is something the user can do about it, it leads to the section of the
 * product form where it is done.
 *
 * The form is mounted next to the panel, not inside it: closing the panel would unmount it and
 * take the dialog with it. The panel's button clicks a hidden trigger of the form.
 */
export function LockedEditPencil({ title, description, action }: LockedEditPencilProps) {
  const t = useTranslations("products.lockedEdit");
  const formTriggerRef = useRef<HTMLButtonElement>(null);

  // `title`, not `tooltip`: a Button with `tooltip` cannot be the trigger of a panel
  const pencil = (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label={title}
      title={title}
      data-row-interactive="true"
      className="cursor-help text-muted-foreground opacity-40 transition-opacity hover:opacity-80 focus-visible:opacity-80"
      onClick={(event) => event.stopPropagation()}
    >
      <Pencil className="size-3" />
    </Button>
  );

  return (
    <>
      <PopoverDrawer title={title} description={description} closeLabel={t("close")} contentClassName="w-80" trigger={pencil}>
        {(close) => (
          <div className="flex flex-col gap-3">
            {action && (
              <Button
                onClick={() => {
                  close();
                  formTriggerRef.current?.click();
                }}
              >
                {action.label}
              </Button>
            )}
          </div>
        )}
      </PopoverDrawer>
      {action && (
        <EditProductForm
          productId={action.productId}
          storeId={action.storeId}
          subdomain={action.subdomain}
          canManageStock={action.canManageStock}
          section={action.section}
          // Exception: hidden trigger (no UI) that the code clicks to open the form, like the keyboard-shortcuts one
          trigger={<button ref={formTriggerRef} type="button" hidden aria-hidden tabIndex={-1} />}
        />
      )}
    </>
  );
}
