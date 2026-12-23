"use client";

import { InfoIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";

import { Button } from "@/features/global/components/button/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/features/global/components/tooltip/tooltip";
import { Text } from "@/features/global/components/typography/text/text";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import type { AutocompleteFieldProps } from "@/features/global/types/form";
import {
  Command,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/features/shadcn/components/ui/command";
import { Field, FieldLabel } from "@/features/shadcn/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/features/shadcn/components/ui/input-group";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/features/shadcn/components/ui/popover";

/**
 * Text input with a list of suggestions (an autocomplete).
 * - Desktop: a popover anchored under the input, with the fields' 4px radius. Clicking the input
 *   itself never closes it (the input is the anchor, not the trigger, so it is kept as "inside").
 * - Phones: the field opens a bottom sheet with its own input (focused) and the list, so the list
 *   is never hidden behind the keyboard.
 * Free typing stays possible on both: no match just means nothing is picked.
 */
export function AutocompleteField({
  label,
  value,
  onValueChange,
  onSelectOption,
  options,
  placeholder,
  tooltip,
  icon,
  autoFocus,
}: AutocompleteFieldProps) {
  const isMobile = useIsMobile();
  const tDialog = useTranslations("global.dialog");
  const [open, setOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetInputRef = useRef<HTMLInputElement>(null);

  const suggestions = useMemo(() => {
    const query = value.trim().toLowerCase();
    if (!query) return options;
    return options.filter((option) => option.label.toLowerCase().includes(query));
  }, [options, value]);

  const showSuggestions = open && suggestions.length > 0;

  const infoAddon = tooltip ? (
    <InputGroupAddon align="inline-end">
      <Tooltip>
        <TooltipTrigger asChild>
          <InputGroupButton variant="ghost" aria-label={label} size="icon-xs">
            <InfoIcon />
          </InputGroupButton>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">
          <Text size="inherit" tone="inherit">{tooltip}</Text>
        </TooltipContent>
      </Tooltip>
    </InputGroupAddon>
  ) : null;

  if (isMobile) {
    return (
      <Field>
        <FieldLabel>{label}</FieldLabel>
        <InputGroup className="bg-card!">
          {icon && <InputGroupAddon>{icon}</InputGroupAddon>}
          <InputGroupInput
            readOnly
            placeholder={placeholder}
            value={value}
            autoComplete="off"
            onClick={() => setSheetOpen(true)}
          />
          {infoAddon}
        </InputGroup>
        <Dialog responsive="drawer-mobile" open={sheetOpen} onOpenChange={setSheetOpen}>
          <DialogContent
            className="max-h-[85dvh]"
            // The sheet takes focus on open; send it to the input instead so the user can type at once.
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              sheetInputRef.current?.focus();
            }}
          >
            <DialogHeader>
              <DialogTitle>{label}</DialogTitle>
              <DialogDescription>{tDialog("autocompleteDescription")}</DialogDescription>
            </DialogHeader>
            <DialogBody>
              <InputGroup className="bg-card!">
                {icon && <InputGroupAddon>{icon}</InputGroupAddon>}
                <InputGroupInput
                  ref={sheetInputRef}
                  placeholder={placeholder}
                  value={value}
                  autoComplete="off"
                  onChange={(e) => onValueChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      setSheetOpen(false);
                    }
                  }}
                />
              </InputGroup>
              <div className="mt-2 flex max-h-[45dvh] flex-col gap-0.5 overflow-y-auto">
                {suggestions.map((option) => (
                  <Button
                    key={option.value}
                    type="button"
                    variant="ghost"
                    noTooltip
                    className="w-full justify-start"
                    onClick={() => {
                      onSelectOption(option);
                      setSheetOpen(false);
                    }}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
              <Button type="button" className="mt-3 w-full" noTooltip onClick={() => setSheetOpen(false)}>
                {tDialog("close")}
              </Button>
            </DialogBody>
          </DialogContent>
        </Dialog>
      </Field>
    );
  }

  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Popover open={showSuggestions} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <InputGroup className="bg-card!" data-autocomplete-anchor>
            {icon && <InputGroupAddon>{icon}</InputGroupAddon>}
            <InputGroupInput
              placeholder={placeholder}
              value={value}
              autoFocus={autoFocus}
              autoComplete="off"
              onFocus={() => setOpen(true)}
              onClick={() => setOpen(true)}
              onChange={(e) => {
                onValueChange(e.target.value);
                setOpen(true);
              }}
            />
            {infoAddon}
          </InputGroup>
        </PopoverAnchor>
        <PopoverContent
          align="start"
          className="w-[--radix-popover-trigger-width] rounded-[4px] p-0"
          onOpenAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => {
            // A click or focus on the input is the user working with it, not leaving it.
            const target = e.target as HTMLElement | null;
            if (target?.closest("[data-autocomplete-anchor]")) e.preventDefault();
          }}
        >
          <Command shouldFilter={false}>
            <CommandList>
              <CommandGroup>
                {suggestions.map((option) => (
                  <CommandItem
                    key={option.value}
                    value={option.label}
                    onSelect={() => {
                      onSelectOption(option);
                      setOpen(false);
                    }}
                  >
                    {option.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </Field>
  );
}
