/**
 * Fields compared to tell what changed in an edit. Each id needs a label in
 * `activityLog.fields.<id>` (messages). Sensitive fields such as salary are left out on purpose.
 */
export const PRODUCT_DIFF_FIELDS = [
  'name', 'description', 'slug', 'brand', 'status', 'isDigital', 'isFeatured', 'isNew',
  'allowPromotions', 'trackInventory', 'tracksExpiry', 'expiryAlertDaysOverride',
  'seoTitle', 'seoDescription', 'urlSlug', 'ogImageUrl',
] as const;

export const VARIANT_DIFF_FIELDS = ['sku', 'price', 'cost', 'barcode'] as const;

export const BRANCH_DIFF_FIELDS = [
  'name', 'phone', 'email', 'address', 'openingHours', 'isMain', 'supportsDelivery',
  'supportsPickup', 'deliveryFlatRate', 'deliveryFreeAbove',
] as const;

export const EMPLOYEE_DIFF_FIELDS = [
  'role', 'position', 'department',
  'can_create_orders', 'can_update_orders', 'can_create_products', 'can_update_products',
  'can_manage_stock', 'can_approve_batch_adjustments', 'can_process_refunds', 'can_view_reports',
  'can_manage_employees', 'can_manage_branches', 'can_manage_store', 'can_manage_promotions',
  'can_operate_cash_register', 'can_record_cash_movements', 'can_supervise_cash_registers',
] as const;
