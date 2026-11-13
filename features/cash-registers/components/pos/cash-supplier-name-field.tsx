'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';

import { listCashSupplierNamesAction } from '@/features/cash-registers/actions/list-cash-supplier-names.action';
import type { CashSupplierNameFieldProps } from '@/features/cash-registers/types/cash-registers.types';
import { Button } from '@/features/global/components/button/button';
import { InputField } from '@/features/global/components/form/input-field';

/** Wait this long after the last keystroke before asking the server. */
const SUGGESTIONS_DEBOUNCE_MS = 250;

/**
 * Cash Supplier Name Field
 *
 * Free text with suggestions from the store's supplier names already used in
 * movements and pending supplier payments (`listCashSupplierNamesAction`,
 * spec §4.7). Picking one reuses its exact spelling; typing a new name is
 * fine. The suggestions are listed under the field instead of in a popover:
 * the field lives inside a dialog that is a bottom drawer on the phone.
 */
export function CashSupplierNameField({ storeId, name, label, placeholder = '' }: CashSupplierNameFieldProps) {
  const t = useTranslations('store.cashRegisters.movementDialog');
  const { control, setValue } = useFormContext();
  const typed = (useWatch({ control, name }) as string | undefined) ?? '';
  const [suggestions, setSuggestions] = useState<string[]>([]);

  useEffect(() => {
    const query = typed.trim();
    if (!query) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      listCashSupplierNamesAction(storeId, query)
        .then((result) => {
          if (!cancelled) setSuggestions(!result.hasError && result.payload ? result.payload : []);
        })
        .catch(() => {
          if (!cancelled) setSuggestions([]);
        });
    }, SUGGESTIONS_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [storeId, typed]);

  // Already picked (or typed exactly): nothing left to suggest
  const visible = suggestions.filter((suggestion) => suggestion !== typed.trim());

  return (
    <div className="space-y-1.5">
      <InputField name={name} label={label} placeholder={placeholder} maxLength={120} isRequired />
      {visible.length > 0 && (
        <div className="flex flex-wrap gap-1" role="list" aria-label={t('supplierSuggestions')}>
          {visible.map((suggestion) => (
            <Button
              key={suggestion}
              role="listitem"
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setValue(name, suggestion, { shouldValidate: true, shouldDirty: true })}
            >
              {suggestion}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
