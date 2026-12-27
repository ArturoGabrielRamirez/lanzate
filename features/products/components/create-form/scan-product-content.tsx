"use client";

import {
  AlertCircle,
  CheckCircle2,
  Tag,
  DollarSign,
  FileText,
  Building2,
} from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useCallback, useRef, useState } from "react";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { ActionButton } from "@/features/global/components/button/action-button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import {
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { CameraView } from "@/features/global/components/media/camera/camera-view";
import { Spinner } from "@/features/global/components/spinner/spinner";
import { Text } from "@/features/global/components/typography/text/text";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { scanProductAction } from "@/features/products/actions/scan-product.action";
import type {
  ScanPhase,
  ScanProductContentProps,
  ScanProductResult,
} from "@/features/products/types/scan-product.types";

export function ScanProductContent({ onComplete, onGoBack, onCancel }: ScanProductContentProps) {
  const t = useTranslations("products.create.scan");
  const [phase, setPhase] = useState<ScanPhase>("camera");
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [result, setResult] = useState<ScanProductResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Prevents the camera onClose from navigating away after the photo is confirmed
  const photoConfirmedRef = useRef(false);

  const handleScan = useCallback(async (file: File) => {
    setError(null);
    setPhase("processing");

    const formData = new FormData();
    formData.append("file", file);

    const response = await scanProductAction(formData);

    if (response.hasError || !response.payload) {
      setError(response.message ?? t("defaultError"));
      setPhase("camera");
      setCapturedUrl(null);
      photoConfirmedRef.current = false;
      return;
    }

    setResult(response.payload);
    setPhase("confirm");
  }, [t]);

  const handleCapture = useCallback(
    (file: File) => {
      photoConfirmedRef.current = true;
      setCapturedUrl(URL.createObjectURL(file));
      handleScan(file);
    },
    [handleScan]
  );

  const handleCameraClose = useCallback(() => {
    if (!photoConfirmedRef.current) {
      onGoBack();
    }
    // If photo was confirmed, onClose is fired by the camera hook after onCapture — ignore it
  }, [onGoBack]);

  const handleRetry = useCallback(() => {
    if (capturedUrl) {
      URL.revokeObjectURL(capturedUrl);
    }
    setCapturedUrl(null);
    setResult(null);
    setError(null);
    photoConfirmedRef.current = false;
    setPhase("camera");
  }, [capturedUrl]);

  // ─── Camera phase ────────────────────────────────────────────────────────────
  if (phase === "camera") {
    return (
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {error
              ? error
              : t("description")}
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className="flex flex-col gap-4">
            {error && (
              <BaseSurface variant="destructive" padding="sm" rounded="sm" role="alert" className="flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0 text-destructive" />
                <Text size="xs" tone="destructive">{error}</Text>
              </BaseSurface>
            )}

            <CameraView
              onCapture={handleCapture}
              onClose={handleCameraClose}
            />
          </div>
        </DialogBody>

        {/* The photo is taken in the camera view: the footer only goes back or cancels */}
        <DialogFooter>
          <CancelButton onClick={onCancel} label={t("cancel")} data-footer-align="start" />
          <ActionButton action="back" label={t("goBack")} onClick={onGoBack} />
        </DialogFooter>
      </DialogContent>
    );
  }

  // ─── Processing phase ────────────────────────────────────────────────────────
  if (phase === "processing") {
    return (
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("processingTitle")}</DialogTitle>
          <DialogDescription>
            {t("processingDescription")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-6 py-8">
          {capturedUrl && (
            <div className="relative size-32 overflow-hidden rounded-lg border">
              <Image
                src={capturedUrl}
                alt={t("imageAlt")}
                fill
                className="object-cover"
              />
            </div>
          )}
          <div className="flex flex-col items-center gap-3 text-center">
            <Spinner size="lg" className="text-primary" />
            <Text size="xs">
              {t("processingWait")}
            </Text>
          </div>
        </div>
      </DialogContent>
    );
  }

  // ─── Confirm phase ───────────────────────────────────────────────────────────
  if (phase === "confirm" && result) {
    const fields = [
      { icon: <Tag className="size-4" />, label: t("fieldName"), value: result.name },
      { icon: <FileText className="size-4" />, label: t("fieldDescription"), value: result.description },
      ...(result.brand ? [{ icon: <Building2 className="size-4" />, label: t("fieldBrand"), value: result.brand }] : []),
      ...(result.estimatedPrice != null
        ? [
          {
            icon: <DollarSign className="size-4" />,
            label: t("fieldEstimatedPrice"),
            value: `$${result.estimatedPrice.toLocaleString("es-AR")}`,
          },
        ]
        : []),
    ];

    return (
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("confirmTitle")}</DialogTitle>
          <DialogDescription>{result.identifiedAs}</DialogDescription>
        </DialogHeader>

        <DialogBody>
        <div className="flex flex-col gap-4">
          {capturedUrl && (
            <div className="relative h-40 overflow-hidden rounded-lg border">
              <Image
                src={capturedUrl}
                alt={t("imageAlt")}
                fill
                className="object-cover"
              />
            </div>
          )}

          <div className="rounded-md border bg-muted/30 p-3">
            <Typography as="p" variant="eyebrow" weight="medium" className="mb-2 text-xs">
              {t("generatedData")}
            </Typography>
            <ul className="flex flex-col gap-2">
              {fields.map(({ icon, label, value }) => (
                <li key={label} className="flex items-start gap-2 text-sm">
                  <span className="mt-0.5 text-primary">{icon}</span>
                  <span className="min-w-0">
                    <span className="font-medium">{label}: </span>
                    <span className="text-muted-foreground line-clamp-2">{value}</span>
                  </span>
                  <CheckCircle2 className="ml-auto mt-0.5 size-4 shrink-0 text-green-500" />
                </li>
              ))}
            </ul>
          </div>

          <Text size="xs" align="center">
            {t("confirmPrompt")}
          </Text>
        </div>
        </DialogBody>

        <DialogFooter
          start={<ActionButton action="retry" label={t("retry")} onClick={handleRetry} />}
        >
          <CancelButton onClick={onCancel} label={t("cancel")} />
          <ActionButton action="confirm" label={t("confirm")} onClick={() => onComplete(result)} />
        </DialogFooter>
      </DialogContent>
    );
  }

  return null;
}
