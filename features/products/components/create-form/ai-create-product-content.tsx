"use client";

import { AlertCircle, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";

import { ActionButton } from "@/features/global/components/button/action-button";
import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import {
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Spinner } from "@/features/global/components/spinner/spinner";
import { aiCreateProductAction } from "@/features/products/actions/ai-create-product.action";
import { MAX_DESCRIPTION_LENGTH, MIN_DESCRIPTION_LENGTH } from "@/features/products/constants/ai-create-product";
import type { AiCreateProductContentProps, AiCreateProductPhase } from "@/features/products/types/ai-create-product.types";
import { Textarea } from "@/features/shadcn/components/ui/textarea";

export function AiCreateProductContent({ onComplete, onGoBack, onCancel }: AiCreateProductContentProps) {
  const t = useTranslations("products.create.ai");
  const [phase, setPhase] = useState<AiCreateProductPhase>("input");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = useCallback(async () => {
    if (description.trim().length < MIN_DESCRIPTION_LENGTH) return;

    setError(null);
    setPhase("processing");

    const formData = new FormData();
    formData.append("description", description.trim());

    const response = await aiCreateProductAction(formData);

    if (response.hasError || !response.payload) {
      setError(response.message ?? t("defaultError"));
      setPhase("input");
      return;
    }

    onComplete(response.payload);
  }, [description, onComplete, t]);

  const charCount = description.length;
  const isValid = charCount >= MIN_DESCRIPTION_LENGTH;

  // ─── Input phase ─────────────────────────────────────────────────────────────
  if (phase === "input") {
    return (
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {t("description")}
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
        <div className="flex flex-col gap-3">
          {error && (
            <div className="flex items-start gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              {error}
            </div>
          )}

          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t("placeholder")}
            rows={5}
            maxLength={MAX_DESCRIPTION_LENGTH}
            className="resize-none bg-card"
            autoFocus
          />

          <div className="flex justify-end">
            <span className={`text-xs ${charCount > MAX_DESCRIPTION_LENGTH * 0.9 ? "text-destructive" : "text-muted-foreground"}`}>
              {charCount}/{MAX_DESCRIPTION_LENGTH}
            </span>
          </div>
        </div>
        </DialogBody>

        <DialogFooter layout="actions">
          <CancelButton onClick={onCancel} label={t("cancel")} iconOnlyOnMobile data-footer-align="start" />
          <ActionButton action="back" label={t("goBack")} onClick={onGoBack} />
          <Button onClick={handleSubmit} disabled={!isValid} startIcon={<Sparkles className="size-4" />}>
            {t("generate")}
          </Button>
        </DialogFooter>
      </DialogContent>
    );
  }

  // ─── Processing phase ─────────────────────────────────────────────────────────
  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{t("processingTitle")}</DialogTitle>
        <DialogDescription>
          {t("processingDescription")}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col items-center gap-6 py-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <Spinner size="lg" className="text-primary" />
          <p className="text-sm text-muted-foreground">
            {t("processingWait")}
          </p>
        </div>
        {description && (
          <p className="max-w-xs text-center text-xs italic text-muted-foreground line-clamp-3">
            &quot;{description.length > 80 ? `${description.slice(0, 80)}...` : description}&quot;
          </p>
        )}
      </div>
    </DialogContent>
  );
}
