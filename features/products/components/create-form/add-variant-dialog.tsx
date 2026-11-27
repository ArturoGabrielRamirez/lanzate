"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { DialogFormFooter } from "@/features/global/components/dialog/dialog-form-footer";
import { InputField, SelectField } from "@/features/global/components/form";
import { Text } from "@/features/global/components/typography/text/text";
import { ADD_VARIANT_NEW_VALUE } from "@/features/products/constants/add-variant.constants";
import type { AddVariantDialogProps } from "@/features/products/types/add-variant-dialog.types";
import type { VariantSelection } from "@/features/products/types/add-variant.types";
import { addVariantCombination } from "@/features/products/utils/add-variant-combination";

/**
 * Add one variant on its own: a value of each option (or a new one), and only that combination is
 * created. The variants table is the product of the options, so adding "Naranja" to Sabor from the
 * option editor creates one variant per size; this is the way to add just the one that is sold.
 *
 * The result is computed on every render with the same function that applies it, so the preview, the
 * "already exists" notice and the button cannot disagree with what is added.
 */
export function AddVariantDialog({ open, onOpenChange, state, trackInventory, onConfirm }: AddVariantDialogProps) {
  const t = useTranslations("products.create.steps.optionsVariants");
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [typed, setTyped] = useState<Record<string, string>>({});

  const reset = () => {
    setPicks({});
    setTyped({});
  };

  const selections: VariantSelection[] = state.options.map((option) =>
    picks[option.id] === ADD_VARIANT_NEW_VALUE
      ? { optionId: option.id, newValue: typed[option.id] ?? "" }
      : { optionId: option.id, valueId: picks[option.id] }
  );
  const result = addVariantCombination(state, selections, trackInventory);
  const addsNewValue = state.options.length > 1 && state.options.some((option) => picks[option.id] === ADD_VARIANT_NEW_VALUE);

  const handleOpenChange = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const handleConfirm = () => {
    if (!result.ok) return;
    onConfirm(result.state, result.added);
    reset();
  };

  // The combination as the merchant picked it, to tell which one already exists
  const pickedLabel = state.options
    .map((option) =>
      picks[option.id] === ADD_VARIANT_NEW_VALUE
        ? (typed[option.id] ?? "").trim()
        : (option.values.find((value) => value.id === picks[option.id])?.value ?? "")
    )
    .join(" / ");

  return (
    <Dialog open={open} onOpenChange={handleOpenChange} responsive="drawer-mobile" nested>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t("addVariantTitle")}</DialogTitle>
          <DialogDescription>{t("addVariantDescription")}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <div className="space-y-4">
            {state.options.map((option) => (
              <div key={option.id} className="space-y-1.5">
                <SelectField
                  label={option.name}
                  value={picks[option.id] ?? ""}
                  onChange={(value) => setPicks((previous) => ({ ...previous, [option.id]: value }))}
                  placeholder={t("addVariantPickPlaceholder")}
                  options={[
                    ...option.values.map((value) => ({ value: value.id, label: value.value })),
                    { value: ADD_VARIANT_NEW_VALUE, label: t("addVariantNewValueOption") },
                  ]}
                />
                {picks[option.id] === ADD_VARIANT_NEW_VALUE && (
                  <InputField
                    label={t("addVariantNewValueLabel", { option: option.name })}
                    hideLabel
                    placeholder={t("addVariantNewValuePlaceholder")}
                    value={typed[option.id] ?? ""}
                    onChange={(event) => setTyped((previous) => ({ ...previous, [option.id]: event.target.value }))}
                    autoFocus
                  />
                )}
              </div>
            ))}
          </div>

          <div className="min-h-10 space-y-1 text-sm">
            {result.ok && (
              <Text size="inherit" tone="foreground">{t("addVariantPreview", { label: result.added.attributeCombination })}</Text>
            )}
            {!result.ok && result.reason === "duplicate" && (
              <Text role="alert" size="inherit" tone="destructive">
                {t("addVariantDuplicate", { label: pickedLabel })}
              </Text>
            )}
            {addsNewValue && <Text size="caption">{t("addVariantLeftOutNote")}</Text>}
          </div>

          <DialogFormFooter
            submit="create"
            submitLabel={t("addVariantConfirm")}
            onSubmit={handleConfirm}
            submitDisabled={!result.ok}
            cancelLabel={t("cancelButton")}
            onCancel={() => handleOpenChange(false)}
          />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
