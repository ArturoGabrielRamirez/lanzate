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
    <div className="flex gap-2 items-center" ref={containerRef} data-pos-search-container>
      <InputField
        label={t('searchProduct')}
        hideLabel
        value={value}
        onChange={(e) => onChange((e as React.ChangeEvent<HTMLInputElement>).target.value)}
        placeholder={t('searchPlaceholder')}
        startIcon={<Search className="w-4 h-4 text-zinc-500" />}
        tooltip={t('searchTooltip')}
        endIcon={
          value.length > 0 ? (
            <Button
              onClick={() => onChange('')}
              aria-label="Clear search"
              variant="destructive"
            >
              <X className="w-4 h-4" />
            </Button>
          ) : (
            <InlineShortcut keys={['B']} className="ml-0 mr-1 pointer-events-none" />
          )
        }
        className="flex-1"
      />
      {onScan && (
        <Button
          variant="secondary"
          size="default"
          onClick={onScan}
          tooltip={t('scanProducts')}
          aria-label={t('scanBarcode')}
          className="hidden lg:flex shrink-0"
        >
          <ScanLine className="w-4 h-4" />
          <InlineShortcut keys={['S']} />
        </Button>
      )}
    </div>
  )
}
