"use client";

import { Tag } from "lucide-react";
import { useEffect, useState } from "react";

import { AutocompleteField } from "@/features/global/components/form/autocomplete-field";
import { getStoreAttributeDefinitionsAction } from "@/features/products/actions";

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

  useEffect(() => {
    if (!storeId) return;
    getStoreAttributeDefinitionsAction(storeId).then((result) => {
      if (!result.hasError && result.payload) {
        setDefinitions(result.payload as AttributeDefinitionSuggestion[]);
      }
    });
  }, [storeId]);

  return (
    <AutocompleteField
      label={label}
      value={value}
      placeholder={placeholder}
      tooltip={tooltip}
      autoFocus={autoFocus}
      icon={<Tag />}
      options={definitions.map((def) => ({ value: def.id, label: def.name }))}
      onValueChange={(name) => onChange(name)}
      onSelectOption={(option) => {
        const definition = definitions.find((def) => def.id === option.value);
        onChange(option.label, definition?.type);
      }}
    />
  );
}
