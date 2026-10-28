export const CATEGORY_LABELS: Record<string, string> = {
  technical: 'Problema técnico',
  products: 'Gestión de productos',
  ecommerce: 'E-commerce y ventas',
  subdomain: 'Subdominios y dominio',
  billing: 'Cuenta y facturación',
  integrations: 'Integraciones',
  general: 'Consulta general',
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
