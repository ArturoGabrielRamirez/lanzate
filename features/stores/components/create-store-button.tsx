"use client";

import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import { useOfflineWriteGuard } from "@/features/offline/hooks/use-offline-write-guard";
import { CreateStoreForm } from "@/features/stores/components/create-store-form";
import type { CreateStoreButtonProps } from "@/features/stores/types";

/**
 * CreateStoreButton Component
 *
 * A button that opens a dialog to create a new store.
 * This is a simple button + dialog component without access control logic.
 * For access control (limit enforcement), wrap with CreateStoreButtonGate.
 *
 * @example
 * ```tsx
 * // Simple usage (no access control)
 * <CreateStoreButton />
 *
 * // With access control (recommended)
 * <CreateStoreButtonGate
 *   currentStoreCount={2}
 *   accountType="FREE"
 * />
 * ```
 */
export function CreateStoreButton({
  className,
  disabled = false,
  id,
}: CreateStoreButtonProps) {
  const t = useTranslations("store.create");
  // Creating a store needs the server: without a connection it is disabled (saved home pages, offline stage 6).
  const writeGuard = useOfflineWriteGuard();

  return (
    <CreateStoreForm
      trigger={
        <Button
          id={id}
          disabled={disabled || writeGuard.isOffline}
          // When the gate disabled it (plan limit), the gate already shows its own tooltip: two would overlap.
          tooltip={disabled ? undefined : writeGuard.tooltip}
          className={className}
          startIcon={<PlusIcon />}
          size={"lg"}
        >
          {t("button")}
        </Button>
      }
    />
  );
}
