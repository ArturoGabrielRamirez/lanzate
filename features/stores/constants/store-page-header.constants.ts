export interface StoreSegmentConfig {
  title: string
  label: string
}

export const STORE_SEGMENT_CONFIG: Record<string, StoreSegmentConfig> = {
  "":           { title: "Dashboard",   label: "" },
  products:     { title: "Productos",   label: "Productos" },
  orders:       { title: "Órdenes",     label: "Órdenes" },
  operations:   { title: "Operaciones", label: "Operaciones" },
  history:      { title: "Historial",   label: "Historial" },
} as const

export function getStoreSegmentConfig(t: (key: string) => string): Record<string, StoreSegmentConfig> {
  return {
    "":         { title: "Dashboard",  label: "" },
    products:   { title: t('products'),   label: t('products') },
    orders:     { title: t('orders'),     label: t('orders') },
    operations: { title: t('operations'), label: t('operations') },
    history:    { title: t('history'),    label: t('history') },
  }
}
