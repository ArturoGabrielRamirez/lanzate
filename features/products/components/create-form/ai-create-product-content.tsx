"use client";

import { AlertCircle, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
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
import { InputField } from '@/features/global/components/form';
import { Spinner } from "@/features/global/components/spinner/spinner";
import { Text } from "@/features/global/components/typography/text/text";
import { aiCreateProductAction } from "@/features/products/actions/ai-create-product.action";
import { MAX_DESCRIPTION_LENGTH, MIN_DESCRIPTION_LENGTH } from "@/features/products/constants/ai-create-product";
import type { AiCreateProductContentProps, AiCreateProductPhase } from "@/features/products/types/ai-create-product.types";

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
            <BaseSurface variant="destructive" padding="sm" rounded="sm" role="alert" className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
              <Text size="xs" tone="destructive">{error}</Text>
            </BaseSurface>
          )}

          <InputField
            as="textarea"
            hideLabel
            label={t("title")}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t("placeholder")}
            rows={5}
            maxLength={MAX_DESCRIPTION_LENGTH}
            description={`${charCount}/${MAX_DESCRIPTION_LENGTH}`}
            autoFocus
          />
        </div>
        </DialogBody>

        <DialogFooter>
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
          <Text size="xs">
            {t("processingWait")}
          </Text>
        </div>
        {description && (
          <Text size="caption" align="center" clamp={3} className="max-w-xs italic">
            &quot;{description.length > 80 ? `${description.slice(0, 80)}...` : description}&quot;
          </Text>
        )}
      </div>
    </DialogContent>
  );
}
