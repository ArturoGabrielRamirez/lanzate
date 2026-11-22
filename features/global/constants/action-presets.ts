import { ArrowLeft, ArrowRight, Check, Eraser, Plus, RotateCcw, Trash2, X } from "lucide-react";

import type { ActionKind, ActionPreset } from "@/features/global/types/action-button.types";

/**
 * One entry per action: the only place that says which icon, variant and text a "Cancel", "Back",
 * "Save"... button has. ActionButton reads it; changing an icon here changes it everywhere.
 * Texts live under `global.actions` in messages/*.json.
 */
export const ACTION_PRESETS: Record<ActionKind, ActionPreset> = {
  cancel: { icon: X, iconPosition: "start", variant: "destructive", labelKey: "cancel", closesDialog: true },
  back: { icon: ArrowLeft, iconPosition: "start", variant: "outline", labelKey: "back", step: "back" },
  next: { icon: ArrowRight, iconPosition: "end", variant: "default", labelKey: "next", step: "next" },
  finish: { icon: Check, iconPosition: "end", variant: "default", labelKey: "finish", submits: true },
  save: { icon: Check, iconPosition: "start", variant: "default", labelKey: "save", submits: true },
  create: { icon: Plus, iconPosition: "start", variant: "default", labelKey: "create", submits: true },
  confirm: { icon: Check, iconPosition: "start", variant: "default", labelKey: "confirm", submits: true },
  delete: { icon: Trash2, iconPosition: "start", variant: "destructive", labelKey: "delete" },
  close: { icon: X, iconPosition: "start", variant: "outline", labelKey: "close", closesDialog: true },
  done: { icon: Check, iconPosition: "start", variant: "default", labelKey: "done", closesDialog: true },
  clear: { icon: Eraser, iconPosition: "start", variant: "outline", labelKey: "clear" },
  retry: { icon: RotateCcw, iconPosition: "start", variant: "outline", labelKey: "retry" },
};
