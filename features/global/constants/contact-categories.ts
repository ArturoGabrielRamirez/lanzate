export const CATEGORY_LABELS: Record<string, string> = {
  technical: 'Problema técnico',
  products: 'Gestión de productos',
  ecommerce: 'E-commerce y ventas',
  subdomain: 'Subdominios y dominio',
  billing: 'Cuenta y facturación',
  integrations: 'Integraciones',
  general: 'Consulta general',
};

export const CATEGORY_COLORS: Record<string, string> = {
  technical: '#ef4444',
  products: '#f59e0b',
  ecommerce: '#10b981',
  subdomain: '#3b82f6',
  billing: '#8b5cf6',
  integrations: '#ec4899',
  general: '#6b7280',
};

export const CATEGORY_OPTIONS = [
  { value: 'technical', label: CATEGORY_LABELS.technical },
  { value: 'products', label: CATEGORY_LABELS.products },
  { value: 'ecommerce', label: CATEGORY_LABELS.ecommerce },
  { value: 'subdomain', label: CATEGORY_LABELS.subdomain },
  { value: 'billing', label: CATEGORY_LABELS.billing },
  { value: 'integrations', label: CATEGORY_LABELS.integrations },
  { value: 'general', label: CATEGORY_LABELS.general },
] as const;
