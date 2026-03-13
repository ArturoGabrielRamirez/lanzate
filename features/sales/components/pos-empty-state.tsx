'use client'

import { ShoppingCart } from 'lucide-react'
import { useTranslations } from 'next-intl'

export function PosEmptyState() {
  const t = useTranslations('sales.pos')
  return (
    <div className="flex flex-col items-center justify-center h-full select-none py-16 px-4">
      <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800/60 flex items-center justify-center mb-4">
        <ShoppingCart className="w-7 h-7 text-zinc-700" />
      </div>
      <p className="text-zinc-300 font-medium text-base mb-1.5">
        {t('emptyCartTitle')}
      </p>
      <p className="text-zinc-600 text-sm text-center max-w-[200px] leading-relaxed">
        {t('emptyCartDescription')}
      </p>
    </div>
  )
}
