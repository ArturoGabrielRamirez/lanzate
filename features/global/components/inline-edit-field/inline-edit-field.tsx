"use client";

import { Check, Pencil, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import { PopoverDrawer } from "@/features/global/components/popover-drawer/popover-drawer";
import { Text } from "@/features/global/components/typography/text/text";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import type { InlineEditFieldProps, InlineEditFormProps } from "@/features/global/types/inline-edit-field.types";
import { parseDecimalInput } from "@/features/global/utils/parse-decimal-input";
import { Input } from "@/features/shadcn/components/ui/input";

/**
 * InlineEditField — a value of a table that is changed from the table, without opening the
 * detail or a form. A pencil next to the value; on a computer the value becomes a field right in
 * the cell (Enter saves, Escape cancels), on a phone the pencil opens a panel from the bottom,
 * since a field inside a cell is too small for a finger.
 *
 * It does not know what it edits: `onSave` does the saving and answers with an error message or
 * null. Without `canEdit` it only shows the value.
 */
export function InlineEditField({ value, display, label, title, onSave, canEdit = true, min = 0, max }: InlineEditFieldProps) {
  const t = useTranslations("global.inlineEdit");
  const isMobile = useIsMobile();
  const [editing, setEditing] = useState(false);

  if (!canEdit) return <>{display}</>;

  if (editing && !isMobile) {
    return (
      <InlineEditForm
        layout="inline"
        value={value}
        label={label}
        min={min}
        max={max}
        onSave={onSave}
        onDone={() => setEditing(false)}
      />
    );
  }

  // `title`, not `tooltip`: a Button with `tooltip` cannot be the trigger of the panel below
  const pencil = (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label={label}
      title={label}
      data-row-interactive="true"
      className="opacity-50 transition-opacity hover:opacity-100 focus-visible:opacity-100"
      onClick={(event) => {
        event.stopPropagation();
        if (!isMobile) setEditing(true);
      }}
    >
      <Pencil className="size-3" />
    </Button>
  );

  return (
    <span className="inline-flex items-center gap-1">
      {display}
      {isMobile ? (
        // No `closeLabel`: the panel has its own Cancel, a second close button would repeat it
        <PopoverDrawer title={title} description={t("description")} trigger={pencil}>
          {(close) => (
            <InlineEditForm layout="panel" value={value} label={label} min={min} max={max} onSave={onSave} onDone={close} />
          )}
        </PopoverDrawer>
      ) : (
        pencil
      )}
    </span>
  );
}

function InlineEditForm({ value, label, min = 0, max, onSave, onDone, layout }: InlineEditFormProps) {
  const t = useTranslations("global.inlineEdit");
  const [text, setText] = useState(String(value));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const submit = async () => {
    const parsed = parseDecimalInput(text);
    if (parsed === null || parsed < min || (max !== undefined && parsed > max)) {
      setError(t("invalid"));
      return;
    }
    if (parsed === value) {
      onDone();
      return;
    }

    setSaving(true);
    setError(null);
    const message = await onSave(parsed);
    setSaving(false);

    if (message) {
      setError(message);
      return;
    }
    onDone();
  };

  const input = (
    <Input
      ref={inputRef}
      type="text"
      inputMode="decimal"
      aria-label={label}
      aria-invalid={error ? true : undefined}
      value={text}
      disabled={saving}
      className={layout === "inline" ? "h-8 w-28 text-right" : "text-right"}
      onChange={(event) => {
        setText(event.target.value);
        setError(null);
      }}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          void submit();
        } else if (event.key === "Escape") {
          event.stopPropagation();
          onDone();
        }
      }}
    />
  );

  const errorText = error ? (
    <Text role="alert" size="caption" tone="destructive">
      {error}
    </Text>
  ) : null;

  if (layout === "panel") {
    return (
      <div className="flex flex-col gap-3">
        {input}
        {errorText}
        <div className="flex gap-2">
          <CancelButton variant="outline" className="flex-1" onClick={onDone} disabled={saving}>
            {t("cancel")}
          </CancelButton>
          <Button className="flex-1" onClick={() => void submit()} isLoading={saving}>
            {t("save")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <span className="inline-flex flex-col items-end gap-1" onClick={(event) => event.stopPropagation()}>
      <span className="inline-flex items-center gap-1">
        {input}
        <Button
          type="button"
          size="icon-xs"
          aria-label={t("save")}
          title={t("save")}
          disabled={saving}
          onClick={() => void submit()}
        >
          <Check className="size-3.5" />
        </Button>
        <Button
          type="button"
          size="icon-xs"
          variant="outline"
          aria-label={t("cancel")}
          title={t("cancel")}
          disabled={saving}
          onClick={onDone}
        >
          <X className="size-3.5" />
        </Button>
      </span>
      {errorText}
    </span>
  );
}
