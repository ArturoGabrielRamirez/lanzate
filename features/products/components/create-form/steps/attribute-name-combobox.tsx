"use client";

import { InfoIcon, Tag } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { getStoreAttributeDefinitionsAction } from "@/features/products/actions";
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
  PopoverContent,
  PopoverTrigger,
} from "@/features/shadcn/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/features/shadcn/components/ui/tooltip";

import type { AttributeType } from "@prisma/client";

type AttributeDefinitionSuggestion = { id: string; name: string; type: AttributeType };

interface AttributeNameComboboxProps {
  storeId?: string;
  value: string;
  onChange: (name: string, type?: AttributeType) => void;
  label: string;
  placeholder?: string;
  tooltip?: string;
  autoFocus?: boolean;
}

/**
 * Attribute-name input with autocomplete suggestions drawn from the store's
 * existing StoreAttributeDefinition rows ("Color", "Talle", ...). Picking a
 * suggestion reuses its exact canonical name (and type) so merchants don't
 * create near-duplicate attributes ("Tamaño" vs "Tamanio") by accident — the
 * actual dedup/canonicalization happens server-side in
 * resolveAttributeDefinition, this is just the UX nudge toward it.
 * Free typing stays possible: no match just means a new definition gets
 * created on save.
 */
export function AttributeNameCombobox({
  storeId,
  value,
  onChange,
  label,
  placeholder,
  tooltip,
  autoFocus,
}: AttributeNameComboboxProps) {
  const [definitions, setDefinitions] = useState<AttributeDefinitionSuggestion[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!storeId) return;
    getStoreAttributeDefinitionsAction(storeId).then((result) => {
      if (!result.hasError && result.payload) {
        setDefinitions(result.payload as AttributeDefinitionSuggestion[]);
      }
    });
  }, [storeId]);

  const suggestions = useMemo(() => {
    const query = value.trim().toLowerCase();
    if (!query) return definitions;
    return definitions.filter((d) => d.name.toLowerCase().includes(query));
  }, [definitions, value]);

  const showSuggestions = open && suggestions.length > 0;

  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Popover open={showSuggestions} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <InputGroup className="bg-card!">
            <InputGroupAddon>
              <Tag />
            </InputGroupAddon>
            <InputGroupInput
              placeholder={placeholder}
              value={value}
              autoFocus={autoFocus}
              autoComplete="off"
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                onChange(e.target.value);
                setOpen(true);
              }}
            />
            {tooltip && (
              <InputGroupAddon align="inline-end">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <InputGroupButton variant="ghost" aria-label={label} size="icon-xs">
                      <InfoIcon />
                    </InputGroupButton>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    <p>{tooltip}</p>
                  </TooltipContent>
                </Tooltip>
              </InputGroupAddon>
            )}
          </InputGroup>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[--radix-popover-trigger-width] p-0"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <Command shouldFilter={false}>
            <CommandList>
              <CommandGroup>
                {suggestions.map((def) => (
                  <CommandItem
                    key={def.id}
                    value={def.name}
                    onSelect={() => {
                      onChange(def.name, def.type);
                      setOpen(false);
                    }}
                  >
                    {def.name}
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
