export const PERMISSION_LABELS: Record<string, string> = {
  can_create_orders: 'Crear órdenes',
  can_update_orders: 'Actualizar órdenes',
  can_create_products: 'Crear productos',
  can_update_products: 'Actualizar productos',
  can_manage_stock: 'Gestionar stock',
  can_process_refunds: 'Procesar devoluciones',
  can_view_reports: 'Ver reportes',
  can_manage_employees: 'Gestionar empleados',
  can_manage_branches: 'Gestionar sucursales',
  can_manage_store: 'Administrar tienda',
};

export const PERMISSION_KEYS = Object.keys(PERMISSION_LABELS);
