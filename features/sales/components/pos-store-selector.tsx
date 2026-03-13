'use client'

import { ChevronDown, Check } from 'lucide-react'

import { Avatar } from '@/features/global/components/avatar/avatar'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'
import { cn } from '@/features/shadcn/utils/cn'
import type { MockStore } from '@/features/sales/types/pos.types'

const MOCK_STORES: MockStore[] = [
  { id: '1', name: 'Mi Tienda Principal', subdomain: 'mi-tienda' },
  { id: '2', name: 'Sucursal Norte', subdomain: 'norte' },
]

interface PosStoreSelectorProps {
  selectedStore: MockStore
  onStoreChange: (store: MockStore) => void
}

export function PosStoreSelector({ selectedStore, onStoreChange }: PosStoreSelectorProps) {
  return (
    <DropDrawer>
      <DropDrawerTrigger asChild>
        <button
          className={cn(
            'flex items-center gap-2 rounded-lg px-2 py-1.5 cursor-pointer',
            'transition-colors hover:bg-zinc-800 active:bg-zinc-700',
          )}
        >
          <Avatar
            size="xs"
            shape="square"
            fallback={selectedStore.name.charAt(0)}
            src={selectedStore.logoUrl}
            alt={selectedStore.name}
          />
          <span className="hidden sm:block text-sm font-medium text-zinc-100 max-w-[120px] truncate">
            {selectedStore.name}
          </span>
          <ChevronDown className="hidden sm:block w-3.5 h-3.5 text-zinc-500 shrink-0" />
        </button>
      </DropDrawerTrigger>

      <DropDrawerContent>
        <DropDrawerLabel>Cambiar tienda</DropDrawerLabel>
        {MOCK_STORES.map((store) => {
          const isSelected = store.id === selectedStore.id
          return (
            <DropDrawerItem
              key={store.id}
              onClick={() => onStoreChange(store)}
              icon={
                isSelected ? (
                  <Check className="w-4 h-4 text-primary" />
                ) : undefined
              }
            >
              <div className="flex items-center gap-2.5">
                <Avatar
                  size="xs"
                  shape="square"
                  fallback={store.name.charAt(0)}
                  src={store.logoUrl}
                  alt={store.name}
                />
                <span className="text-sm">{store.name}</span>
              </div>
            </DropDrawerItem>
          )
        })}
      </DropDrawerContent>
    </DropDrawer>
  )
}
