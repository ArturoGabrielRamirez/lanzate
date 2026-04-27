"use client";

import { Link } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { CopyButton } from "@/features/global/components/button/copy-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import { Input } from "@/features/shadcn/components/ui/input";
import type { ShareStoreDialogProps } from "@/features/stores/types/components";

export function ShareStoreDialog({
  open,
  onOpenChange,
  subdomain,
  storeName,
}: ShareStoreDialogProps) {
  const t = useTranslations("store.share");
  const isMobile = useIsMobile();
  const storeUrl = `https://${subdomain}.lanzate.app`;

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className={isMobile ? "p-0" : undefined}>
          {isMobile ? (
            <DialogTitle className="flex flex-col px-4 py-2 text-sm font-medium text-muted-foreground">
              <span className="font-semibold text-foreground">
                {t("title")}
              </span>
              <span className="text-xs text-muted-foreground">
                {storeName ? t("descriptionWithName", { storeName }) : t("description")}
              </span>
            </DialogTitle>
          ) : (
            <>
              <DialogTitle className="flex items-center gap-2">
                <Link className="h-5 w-5" />
                {t("title")}
              </DialogTitle>
              <DialogDescription>
                {storeName ? t("descriptionWithName", { storeName }) : t("description")}
              </DialogDescription>
            </>
          )}
        </DialogHeader>
        <div className="flex items-center gap-2 px-4 pb-6">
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
