"use client";

import { Link } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { CopyButton } from "@/features/global/components/button/copy-button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/features/shadcn/components/ui/dialog";
import { Input } from "@/features/shadcn/components/ui/input";
import type { ShareStoreDialogProps } from "@/features/stores/types/components";

/**
 * ShareStoreDialog - Dialog for sharing store URL
 *
 * Shows the public store URL and provides copy-to-clipboard functionality.
 */
export function ShareStoreDialog({
  open,
  onOpenChange,
  subdomain,
  storeName,
}: ShareStoreDialogProps) {
  const t = useTranslations("store.share");
  const storeUrl = `https://${subdomain}.lanzate.app`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link className="h-5 w-5" />
            {t("title")}
          </DialogTitle>
          <DialogDescription>
            {storeName
              ? t("descriptionWithName", { storeName })
              : t("description")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2">
          <Input
            value={storeUrl}
            readOnly
            className="flex-1 font-mono text-sm"
          />
          <CopyButton
            value={storeUrl}
            size="icon"
            variant="outline"
            copiedVariant="default"
            onCopy={(success) => success ? toast.success(t("copySuccess")) : toast.error(t("copyError"))}
            aria-label={t("copyButton")}
            className="shrink-0"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
