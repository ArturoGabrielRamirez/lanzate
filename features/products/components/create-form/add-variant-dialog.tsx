"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/features/global/components/button/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { InputField } from "@/features/global/components/form";
import { ADD_VARIANT_NEW_VALUE } from "@/features/products/constants/add-variant.constants";
import type { AddVariantDialogProps } from "@/features/products/types/add-variant-dialog.types";
import type { VariantSelection } from "@/features/products/types/add-variant.types";
import { addVariantCombination } from "@/features/products/utils/add-variant-combination";
import { Label } from "@/features/shadcn/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/features/shadcn/components/ui/select";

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
                <Label className="text-sm">{option.name}</Label>
                <Select
                  value={picks[option.id] ?? ""}
                  onValueChange={(value) => setPicks((previous) => ({ ...previous, [option.id]: value }))}
                >
                  <SelectTrigger aria-label={option.name}>
                    <SelectValue placeholder={t("addVariantPickPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {option.values.map((value) => (
                      <SelectItem key={value.id} value={value.id}>
                        {value.value}
                      </SelectItem>
                    ))}
                    <SelectItem value={ADD_VARIANT_NEW_VALUE}>{t("addVariantNewValueOption")}</SelectItem>
                  </SelectContent>
                </Select>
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
              <p className="text-foreground">{t("addVariantPreview", { label: result.added.attributeCombination })}</p>
            )}
            {!result.ok && result.reason === "duplicate" && (
              <p role="alert" className="text-destructive">
                {t("addVariantDuplicate", { label: pickedLabel })}
              </p>
            )}
            {addsNewValue && <p className="text-xs text-muted-foreground">{t("addVariantLeftOutNote")}</p>}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              {t("cancelButton")}
            </Button>
            <Button type="button" disabled={!result.ok} onClick={handleConfirm}>
              {t("addVariantConfirm")}
            </Button>
          </DialogFooter>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
