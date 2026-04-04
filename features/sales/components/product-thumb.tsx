import { Package } from 'lucide-react'
import Image from 'next/image'

import type { ProductThumbProps } from '@/features/sales/types/pos.types'

export function ProductThumb({ imageUrl, name }: ProductThumbProps) {
  if (!imageUrl) {
    return <Package className="size-5 text-muted-foreground" />
  }
  return (
    <Image
      src={imageUrl}
      alt={name}
      width={32}
      height={32}
      className="rounded-md object-cover size-8"
    />
  )
}
