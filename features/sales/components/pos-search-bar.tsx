'use client'

import { ScanLine, Search, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'

import { Button } from '@/features/global/components/button/button'
import { InputField } from '@/features/global/components/form/input-field'
import { InlineShortcut } from '@/features/global/components/keyboard-shortcuts'
import type { PosSearchBarProps } from '@/features/sales/types'

export function PosSearchBar({ value, onChange, onScan }: PosSearchBarProps) {
  const t = useTranslations('store.sales.pos')
  const containerRef = useRef<HTMLDivElement>(null)

  // Press '/' anywhere (outside an input) to focus the search field
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault()
        containerRef.current?.querySelector('input')?.focus()
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])

  return (
    <div ref={containerRef} data-pos-search-container>
      <InputField
        label={t('searchProduct')}
        hideLabel
        value={value}
        onChange={(e) => onChange((e as React.ChangeEvent<HTMLInputElement>).target.value)}
        placeholder={t('searchPlaceholder')}
        startIcon={<Search className="w-4 h-4 text-zinc-500" />}
        /* tooltip={t('searchTooltip')} */
        endIcon={
          // Pulled to the field's edge (input-group-actions): the same air on the sides as above and below
          <div data-slot="input-group-actions" className="flex items-center gap-1">
            {onScan && (
              <Button
                variant="outline"
                size="icon-sm"
                onClick={onScan}
                tooltip={t('scanProducts')}
                aria-label={t('scanBarcode')}
                shortcutKey="S"
              >
                <ScanLine />
              </Button>
            )}
            {value.length > 0 ? (
              <Button
                variant="destructive"
                size="icon-sm"
                onClick={() => onChange('')}
                aria-label={t('clearSearch')}
              >
                <X />
              </Button>
            ) : (
              <InlineShortcut keys={['B']} className="ml-0 pointer-events-none" />
            )}
          </div>
        }
      />
    </div>
  )
}
