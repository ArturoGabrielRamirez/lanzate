'use client'

import { Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'

import { InputField } from '@/features/global/components/form/input-field'
import type { PosSearchBarProps } from '@/features/sales/types'

export function PosSearchBar({ value, onChange }: PosSearchBarProps) {
  const t = useTranslations('sales.pos')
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
    <div
      ref={containerRef}
      className="px-3 py-2 border-b border-zinc-800/60 bg-zinc-950 shrink-0"
    >
      <InputField
        label={t('searchProduct')}
        hideLabel
        value={value}
        onChange={(e) => onChange((e as React.ChangeEvent<HTMLInputElement>).target.value)}
        placeholder={t('searchPlaceholder')}
        startIcon={<Search className="w-4 h-4 text-zinc-500" />}
        autoFocus
        className="bg-zinc-900 border-zinc-800"
        inputClassName="text-zinc-100 placeholder:text-zinc-600 text-sm"
      />
    </div>
  )
}
