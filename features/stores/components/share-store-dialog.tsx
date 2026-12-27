"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { CopyButton } from "@/features/global/components/button/copy-button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { InputField } from '@/features/global/components/form';
import type { ShareStoreDialogProps } from "@/features/stores/types/components";

export function ShareStoreDialog({
  open,
  onOpenChange,
  subdomain,
  storeName,
}: ShareStoreDialogProps) {
  const t = useTranslations("store.share");
  const storeUrl = `https://${subdomain}.lanzate.app`;

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="max-sm:mb-4">
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {storeName ? t("descriptionWithName", { storeName }) : t("description")}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <InputField hideLabel label={t("title")} placeholder="" value={storeUrl} readOnly />
            </div>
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
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
