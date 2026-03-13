import { ShoppingCart } from 'lucide-react'

export function PosEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center h-full select-none py-16 px-4">
      <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800/60 flex items-center justify-center mb-4">
        <ShoppingCart className="w-7 h-7 text-zinc-700" />
      </div>
      <p className="text-zinc-300 font-medium text-base mb-1.5">
        Carrito vacío
      </p>
      <p className="text-zinc-600 text-sm text-center max-w-[200px] leading-relaxed">
        Escanea un código, busca un producto o tócalo para comenzar
      </p>
    </div>
  )
}
