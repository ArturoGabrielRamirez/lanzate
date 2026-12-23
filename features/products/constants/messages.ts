/**
 * Product Messages Constants
 *
 * This file contains all user-facing message keys used across
 * the product catalog feature. Values are next-intl translation keys
 * so the client can call t(result.message) to display the translated string.
 *
 * These constants ensure consistent messaging across all product flows
 * and make it easier to update messages in a single location.
 */

/**
 * Success Message Keys
 *
 * Translation keys for successful product operations.
 */
export const PRODUCT_SUCCESS_MESSAGES = {
  // Product CRUD
  CREATE: 'products.success.create',
  CREATE_WITH_BRANCH: 'products.success.createWithBranch',
  UPDATE: 'products.success.update',
  DELETE: 'products.success.delete',
  DUPLICATE: 'products.success.duplicate',

  // Bulk operations
  BULK_DELETE: 'products.success.bulkDelete',
  BULK_DELETE_PARTIAL: 'products.success.bulkDeletePartial',
  BULK_ARCHIVE: 'products.success.bulkArchive',
  BULK_ACTIVATE: 'products.success.bulkActivate',
  BULK_DRAFT: 'products.success.bulkDraft',
  BULK_STATUS_UPDATE: 'products.success.bulkStatusUpdate',

  // Status changes
  STATUS_ACTIVATED: 'products.success.statusActivated',
  STATUS_ARCHIVED: 'products.success.statusArchived',
  STATUS_DRAFTED: 'products.success.statusDrafted',

  // Inventory
  INVENTORY_UPDATED: 'products.success.inventoryUpdated',
  INVENTORY_TRANSFERRED: 'products.success.inventoryTransferred',
  BRANCH_STOCK_FETCHED: 'products.success.branchStockFetched',
  STOCK_ADDED: 'products.success.stockAdded',
  STOCK_ADJUSTED: 'products.success.stockAdjusted',

  // Reviews
  REVIEW_CREATED: 'products.success.reviewCreated',
  REVIEW_UPDATED: 'products.success.reviewUpdated',
  REVIEW_DELETED: 'products.success.reviewDeleted',

  // Bundles
  BUNDLE_CREATED: 'products.success.bundleCreated',
  BUNDLE_UPDATED: 'products.success.bundleUpdated',
  BUNDLE_DELETED: 'products.success.bundleDeleted',

  // Images
  IMAGE_UPLOADED: 'products.success.imageUploaded',
  IMAGE_DELETED: 'products.success.imageDeleted',
  IMAGES_REORDERED: 'products.success.imagesReordered',

  // Variants
  VARIANT_CREATED: 'products.success.variantCreated',
  VARIANT_UPDATED: 'products.success.variantUpdated',
  VARIANT_DELETED: 'products.success.variantDeleted',
  CONVERTED_TO_SIMPLE: 'products.success.convertedToSimple',

  // Attributes
  ATTRIBUTE_CREATED: 'products.success.attributeCreated',
  ATTRIBUTE_UPDATED: 'products.success.attributeUpdated',
  ATTRIBUTE_DELETED: 'products.success.attributeDeleted',

  // Fetch operations
  FETCHED: 'products.success.fetched',
  REVIEWS_FETCHED: 'products.success.reviewsFetched',
  BUNDLES_FETCHED: 'products.success.bundlesFetched',
  INVENTORY_FETCHED: 'products.success.inventoryFetched',

  // Scan / AI
  SCAN_IDENTIFIED: 'products.success.scanIdentified',
  AI_GENERATED: 'products.success.aiGenerated',
} as const;

/**
 * Error Message Keys
 *
 * Translation keys for failed product operations.
 */
export const PRODUCT_ERROR_MESSAGES = {
  // General
  GENERIC_ERROR: 'products.errors.genericError',
  NOT_FOUND: 'products.errors.notFound',
  UNAUTHORIZED: 'products.errors.unauthorized',
  NOT_AUTHENTICATED: 'products.errors.notAuthenticated',
  STORE_NOT_FOUND: 'products.errors.storeNotFound',
  BRANCH_NOT_FOUND: 'products.errors.branchNotFound',
  ORDER_ITEM_NOT_FOUND: 'products.errors.orderItemNotFound',
  ORDER_ITEM_MISMATCH: 'products.errors.orderItemMismatch',
  OWNER_PENDING_DELETION: 'products.errors.ownerPendingDeletion',

  // Product operations
  CREATE_FAILED: 'products.errors.createFailed',
  UPDATE_FAILED: 'products.errors.updateFailed',
  DELETE_FAILED: 'products.errors.deleteFailed',
  DELETE_PERMISSION_DENIED: 'products.errors.deletePermissionDenied',
  DUPLICATE_FAILED: 'products.errors.duplicateFailed',

  // Bulk operations
  BULK_NO_SELECTION: 'products.errors.bulkNoSelection',
  BULK_OPERATION_INVALID: 'products.errors.bulkOperationInvalid',
  BULK_OPERATION_FAILED: 'products.errors.bulkOperationFailed',

  // Subscription limits
  ATTRIBUTE_LIMIT_FREE: 'products.errors.attributeLimitFree',
  ATTRIBUTE_LIMIT_PRO: 'products.errors.attributeLimitPro',
  ATTRIBUTE_LIMIT_EXCEEDED: 'products.errors.attributeLimitExceeded',
  PRODUCT_LIMIT_FREE: 'products.errors.productLimitFree',
  PRODUCT_LIMIT_PRO: 'products.errors.productLimitPro',
  PRODUCT_LIMIT_EXCEEDED: 'products.errors.productLimitExceeded',

  // Variant lifecycle (edit)
  VARIANT_HAS_PENDING_ORDERS: 'products.errors.variantHasPendingOrders',
  PRODUCT_DELETE_HAS_PENDING_ORDERS: 'products.errors.productDeleteHasPendingOrders',
  PRODUCT_DELETE_HAS_ACTIVE_BATCHES: 'products.errors.productDeleteHasActiveBatches',
  VARIANT_HAS_ACTIVE_BATCHES: 'products.errors.variantHasActiveBatches',

  // Inventory
  INVENTORY_UPDATE_FAILED: 'products.errors.inventoryUpdateFailed',
  INVENTORY_NOT_FOUND: 'products.errors.inventoryNotFound',
  NEGATIVE_QUANTITY: 'products.errors.negativeQuantity',
  INSUFFICIENT_STOCK: 'products.errors.insufficientStock',
  BRANCHES_DIFFERENT_STORES: 'products.errors.branchesDifferentStores',
  STOCK_MANAGED_BY_EXPIRY: 'products.errors.stockManagedByExpiry',
  ADJUST_INSUFFICIENT_STOCK: 'products.errors.adjustInsufficientStock',
  STOCK_NOT_TRACKED: 'products.errors.stockNotTracked',
  INVENTORY_CONFLICT: 'products.errors.inventoryConflict',
  STOCK_ADJUSTMENT_CONFLICT: 'products.errors.stockAdjustmentConflict',
  STOCK_BELOW_RESERVED: 'products.errors.stockBelowReserved',
  STOCK_UNLIMITED: 'products.errors.stockUnlimited',
  STOCK_ADJUSTMENT_EMPTY: 'products.errors.stockAdjustmentEmpty',

  // Reviews
  REVIEW_CREATE_FAILED: 'products.errors.reviewCreateFailed',
  REVIEW_NOT_FOUND: 'products.errors.reviewNotFound',
  REVIEW_ALREADY_EXISTS: 'products.errors.reviewAlreadyExists',
  REVIEW_PURCHASE_REQUIRED: 'products.errors.reviewPurchaseRequired',
  REVIEW_UNAUTHORIZED: 'products.errors.reviewUnauthorized',

  // Bundles
  BUNDLE_CREATE_FAILED: 'products.errors.bundleCreateFailed',
  BUNDLE_NOT_FOUND: 'products.errors.bundleNotFound',
  BUNDLE_MIN_PRODUCTS: 'products.errors.bundleMinProducts',
  BUNDLE_PRODUCT_NOT_FOUND: 'products.errors.bundleProductNotFound',
  BUNDLE_VARIANT_INVALID: 'products.errors.bundleVariantInvalid',

  // Images
  IMAGE_UPLOAD_FAILED: 'products.errors.imageUploadFailed',
  IMAGE_DELETE_FAILED: 'products.errors.imageDeleteFailed',
  IMAGE_NOT_FOUND: 'products.errors.imageNotFound',
  SINGLE_PRIMARY_IMAGE: 'products.errors.singlePrimaryImage',

  // Variants
  VARIANT_CREATE_FAILED: 'products.errors.variantCreateFailed',
  VARIANT_NOT_FOUND: 'products.errors.variantNotFound',
  VARIANT_ARCHIVED: 'products.errors.variantArchived',
  VARIANT_SKU_EXISTS: 'products.errors.variantSkuExists',

  // Attributes
  ATTRIBUTE_CREATE_FAILED: 'products.errors.attributeCreateFailed',
  ATTRIBUTE_NOT_FOUND: 'products.errors.attributeNotFound',
  ATTRIBUTE_IN_USE: 'products.errors.attributeInUse',

  // Slug
  SLUG_EXISTS: 'products.errors.slugExists',

  // Scan / AI
  SCAN_NO_IMAGE: 'products.errors.scanNoImage',
  SCAN_FILE_TYPE_INVALID: 'products.errors.scanFileTypeInvalid',
  SCAN_FILE_TOO_LARGE: 'products.errors.scanFileTooLarge',
  AI_DESCRIPTION_REQUIRED: 'products.errors.aiDescriptionRequired',
  AI_DESCRIPTION_TOO_SHORT: 'products.errors.aiDescriptionTooShort',
  AI_DESCRIPTION_TOO_LONG: 'products.errors.aiDescriptionTooLong',
} as const;

/**
 * Validation Message Keys
 *
 * Translation keys for form validation.
 */
export const PRODUCT_VALIDATION_MESSAGES = {
  // Required fields
  NAME_REQUIRED: 'products.validation.nameRequired',
  SLUG_REQUIRED: 'products.validation.slugRequired',
  SKU_REQUIRED: 'products.validation.skuRequired',
  PRICE_REQUIRED: 'products.validation.priceRequired',
  RATING_REQUIRED: 'products.validation.ratingRequired',
  REVIEW_TITLE_REQUIRED: 'products.validation.reviewTitleRequired',

  // Name validation
  NAME_MIN_LENGTH: 'products.validation.nameMinLength',
  NAME_MAX_LENGTH: 'products.validation.nameMaxLength',

  // Description validation
  DESCRIPTION_MAX_LENGTH: 'products.validation.descriptionMaxLength',

  // Slug validation
  SLUG_FORMAT: 'products.validation.slugFormat',
  SLUG_MAX_LENGTH: 'products.validation.slugMaxLength',

  // Brand validation
  BRAND_MAX_LENGTH: 'products.validation.brandMaxLength',

  // SEO validation
  SEO_TITLE_MAX_LENGTH: 'products.validation.seoTitleMaxLength',
  SEO_DESCRIPTION_MAX_LENGTH: 'products.validation.seoDescriptionMaxLength',

  // Price validation
  PRICE_TYPE_ERROR: 'products.validation.priceTypeError',
  PRICE_POSITIVE: 'products.validation.pricePositive',
  PRICE_MAX: 'products.validation.priceMax',
  STOCK_ADJUST_INVALID: 'products.validation.stockAdjustInvalid',
  STOCK_ADJUST_REASON_REQUIRED: 'products.validation.stockAdjustReasonRequired',
  STOCK_ADJUST_NOTE_TOO_LONG: 'products.validation.stockAdjustNoteTooLong',

  // SKU validation
  SKU_FORMAT: 'products.validation.skuFormat',
  SKU_MAX_LENGTH: 'products.validation.skuMaxLength',

  // Quantity validation
  QUANTITY_TYPE_ERROR: 'products.validation.quantityTypeError',
  QUANTITY_INTEGER: 'products.validation.quantityInteger',
  QUANTITY_MIN: 'products.validation.quantityMin',

  // Initial lot of a product that tracks expiry (A9)
  INITIAL_BATCH_INVALID: 'products.validation.initialBatchInvalid',

  // Threshold validation
  THRESHOLD_TYPE_ERROR: 'products.validation.thresholdTypeError',
  THRESHOLD_INTEGER: 'products.validation.thresholdInteger',
  THRESHOLD_MIN: 'products.validation.thresholdMin',

  // Rating validation
  RATING_TYPE_ERROR: 'products.validation.ratingTypeError',
  RATING_INTEGER: 'products.validation.ratingInteger',
  RATING_MIN: 'products.validation.ratingMin',
  RATING_MAX: 'products.validation.ratingMax',

  // Review validation
  REVIEW_TITLE_MAX_LENGTH: 'products.validation.reviewTitleMaxLength',
  REVIEW_BODY_MAX_LENGTH: 'products.validation.reviewBodyMaxLength',

  // URL validation
  URL_INVALID: 'products.validation.urlInvalid',
  IMAGE_URL_REQUIRED: 'products.validation.imageUrlRequired',
  DOWNLOAD_URL_REQUIRED: 'products.validation.downloadUrlRequired',

  // Image validation
  IMAGE_ALT_MAX_LENGTH: 'products.validation.imageAltMaxLength',
  IMAGE_MIN_REQUIRED: 'products.validation.imageMinRequired',

  // Variant validation
  VARIANT_ATTRIBUTE_REQUIRED: 'products.validation.variantAttributeRequired',
  ATTRIBUTE_VALUE_REQUIRED: 'products.validation.attributeValueRequired',

  // Attribute validation
  ATTRIBUTE_NAME_REQUIRED: 'products.validation.attributeNameRequired',
  ATTRIBUTE_TYPE_REQUIRED: 'products.validation.attributeTypeRequired',
  ATTRIBUTE_TYPE_INVALID: 'products.validation.attributeTypeInvalid',
  ATTRIBUTE_VALUE_MIN: 'products.validation.attributeValueMin',
  ATTRIBUTE_VALUE_EMPTY: 'products.validation.attributeValueEmpty',

  // Digital product validation
  DIGITAL_FIELDS_REQUIRED: 'products.validation.digitalFieldsRequired',
  FILE_SIZE_REQUIRED: 'products.validation.fileSizeRequired',
  FILE_TYPE_INVALID: 'products.validation.fileTypeInvalid',

  // Per-variant physical dimension validation
  DIMENSION_POSITIVE: 'products.validation.dimensionPositive',
  WEIGHT_UNIT_INVALID: 'products.validation.weightUnitInvalid',
  LENGTH_UNIT_INVALID: 'products.validation.lengthUnitInvalid',

  // Bundle validation
  BUNDLE_NAME_REQUIRED: 'products.validation.bundleNameRequired',
  BUNDLE_PRICE_REQUIRED: 'products.validation.bundlePriceRequired',
  BUNDLE_MIN_ITEMS: 'products.validation.bundleMinItems',
  BUNDLE_PRODUCT_ID_REQUIRED: 'products.validation.bundleProductIdRequired',
  BUNDLE_STORE_ID_REQUIRED: 'products.validation.bundleStoreIdRequired',

  // Status validation
  STATUS_INVALID: 'products.validation.statusInvalid',

  // Inventory transfer validation (relative to products.inventory.transfer namespace)
  SOURCE_BRANCH_REQUIRED: 'validation.sourceBranchRequired',
  DESTINATION_BRANCH_REQUIRED: 'validation.destinationBranchRequired',
  BRANCHES_MUST_DIFFER: 'validation.branchesMustDiffer',
  QUANTITY_REQUIRED: 'products.validation.quantityRequired',
} as const;

/**
 * Inventory Status Message Keys
 *
 * Translation keys for inventory state display.
 */
export const INVENTORY_STATUS_MESSAGES = {
  IN_STOCK: 'products.inventoryStatus.inStock',
  LOW_STOCK: 'products.inventoryStatus.lowStock',
  OUT_OF_STOCK: 'products.inventoryStatus.outOfStock',
  UNLIMITED: 'products.inventoryStatus.unlimited',
  BRANCHES_OF: 'products.inventoryStatus.branchesOf',
  ALSO_UNLIMITED: 'products.inventoryStatus.alsoUnlimited',
  UNITS_AVAILABLE: 'products.inventoryStatus.unitsAvailable',
  UNITS_REMAINING: 'products.inventoryStatus.unitsRemaining',
} as const;

/**
 * Product Status Message Keys
 *
 * Translation keys for product status display.
 */
export const PRODUCT_STATUS_MESSAGES = {
  ACTIVE: 'products.status.active',
  DRAFT: 'products.status.draft',
  ARCHIVED: 'products.status.archived',
} as const;

/**
 * UI Message Keys
 *
 * Translation keys for product-related UI elements.
 */
export const PRODUCT_UI_MESSAGES = {
  // Navigation
  PRODUCTS: 'products.ui.products',

  // Pricing
  STARTING_AT: 'products.ui.startingAt',
  REGULAR_PRICE: 'products.ui.regularPrice',
  SAVE: 'products.ui.save',

  // Product badges
  FEATURED: 'products.ui.featured',
  NEW: 'products.ui.new',
  ON_SALE: 'products.ui.onSale',
  DIGITAL: 'products.ui.digital',

  // Reviews
  NO_REVIEWS: 'products.ui.noReviews',
  REVIEWS_COUNT: 'products.ui.reviewsCount',
  AVERAGE_RATING: 'products.ui.averageRating',
  WRITE_REVIEW: 'products.ui.writeReview',

  // Actions
  ADD_TO_CART: 'products.ui.addToCart',
  BUY_NOW: 'products.ui.buyNow',
  VIEW_DETAILS: 'products.ui.viewDetails',
  DOWNLOAD: 'products.ui.download',

  // Variants
  SELECT_OPTIONS: 'products.ui.selectOptions',
  SELECT_VARIANT: 'products.ui.selectVariant',

  // Form steps
  STEP_BASIC_INFO: 'products.ui.stepBasicInfo',
  STEP_MEDIA: 'products.ui.stepMedia',
  STEP_OPTIONS_VARIANTS: 'products.ui.stepOptionsVariants',
  STEP_TYPE_SPECIFIC: 'products.ui.stepTypeSpecific',
  STEP_CONFIGURATIONS: 'products.ui.stepConfigurations',

  // Empty states
  NO_PRODUCTS: 'products.ui.noProducts',
  NO_PRODUCTS_DESCRIPTION: 'products.ui.noProductsDescription',
  NO_PRODUCTS_FIRST_TITLE: 'products.ui.noProductsFirstTitle',
  NO_PRODUCTS_FIRST_DESCRIPTION: 'products.ui.noProductsFirstDescription',
  NO_VARIANTS: 'products.ui.noVariants',
  NO_IMAGES: 'products.ui.noImages',

  // Confirmations
  CONFIRM_DELETE: 'products.ui.confirmDelete',
  CONFIRM_DELETE_BULK: 'products.ui.confirmDeleteBulk',
  CONFIRM_ARCHIVE: 'products.ui.confirmArchive',
  DELETE_WARNING: 'products.ui.deleteWarning',
} as const;

/**
 * Card Row Message Keys
 *
 * Translation keys for product card row UI elements.
 */
export const PRODUCT_CARD_ROW_MESSAGES = {
  COLLAPSE_ARIA: 'products.cardRow.collapseAria',
  EXPAND_ARIA: 'products.cardRow.expandAria',
  COLLAPSE_ROW_ARIA: 'products.cardRow.collapseRowAria',
  EXPAND_ROW_ARIA: 'products.cardRow.expandRowAria',
  NO_BRAND: 'products.cardRow.noBrand',
  MORE_ACTIONS_ARIA: 'products.cardRow.moreActionsAria',
  MORE_ACTIONS_BUTTON: 'products.cardRow.moreActionsButton',
  EDIT_ARIA: 'products.cardRow.editAria',
  COPY_SKU_ARIA: 'products.cardRow.copySkuAria',
  EDIT: 'products.cardRow.edit',
  EDIT_PRICE: 'products.cardRow.editPrice',
  PRICE_UPDATED: 'products.cardRow.priceUpdated',
  VIEW_DETAILS: 'products.cardRow.viewDetails',
  DUPLICATE: 'products.cardRow.duplicate',
  ARCHIVE: 'products.cardRow.archive',
  DELETE: 'products.cardRow.delete',
  DELETE_BUTTON: 'products.cardRow.deleteButton',
  OUT_OF_STOCK: 'products.cardRow.outOfStock',
  VARIANTS_TITLE: 'products.cardRow.variantsTitle',
  /** Title of the variants list of the product detail (the product row keeps VARIANTS_TITLE) */
  VARIANTS_SELL_TITLE: 'products.cardRow.variantsSellTitle',
  NO_VARIANTS: 'products.cardRow.noVariants',
  SELECT_ARIA: 'products.cardRow.selectAria',
  UNITS_ABBR: 'products.cardRow.unitsAbbr',
  MORE_VARIANTS: 'products.cardRow.moreVariants',
  TRANSFER_STOCK: 'products.cardRow.transferStock',
  TRANSFER_STOCK_ARIA: 'products.cardRow.transferStockAria',
  SELECT_VARIANT: 'products.cardRow.selectVariant',
  BRAND: 'products.cardRow.brand',
  VARIANTS_COUNT: 'products.cardRow.variantsCount',
  BARCODE_LABEL: 'products.cardRow.barcodeLabel',
  DELETE_CONFIRM_TITLE: 'products.cardRow.deleteConfirmTitle',
  DELETE_CONFIRM_DESCRIPTION: 'products.cardRow.deleteConfirmDescription',
  DELETE_CONFIRM_CANCEL: 'products.cardRow.deleteConfirmCancel',
  DELETE_CONFIRM_ACTION: 'products.cardRow.deleteConfirmAction',
  DUPLICATE_CONFIRM_TITLE: 'products.cardRow.duplicateConfirmTitle',
  DUPLICATE_CONFIRM_DESCRIPTION: 'products.cardRow.duplicateConfirmDescription',
  DUPLICATE_CONFIRM_CANCEL: 'products.cardRow.duplicateConfirmCancel',
  DUPLICATE_CONFIRM_ACTION: 'products.cardRow.duplicateConfirmAction',
  DUPLICATE_LOADING: 'products.cardRow.duplicateLoading',
  SIMPLE_PRODUCT: 'products.cardRow.simpleProduct',
  VIEW_VARIANT: 'products.cardRow.viewVariant',
} as const;

/**
 * List Message Keys
 *
 * Translation keys for product list UI elements.
 */
export const PRODUCT_LIST_MESSAGES = {
  LIMIT_TOOLTIP: 'products.list.limitTooltip',
  LIMIT_TOOLTIP_UNLIMITED: 'products.list.limitTooltipUnlimited',
  BULK_ERROR: 'products.list.bulkError',
  BULK_SUCCESS: 'products.list.bulkSuccess',
  UNEXPECTED_ERROR: 'products.list.unexpectedError',
  CREATE_BUTTON: 'products.list.createButton',
  NO_RESULTS_FILTERED: 'products.list.noResultsFiltered',
  CLEAR_FILTERS: 'products.list.clearFilters',
  COLUMN_PRODUCT: 'products.list.columnProduct',
  COLUMN_SKU: 'products.list.columnSku',
  COLUMN_STATUS: 'products.list.columnStatus',
  COLUMN_PRICE: 'products.list.columnPrice',
  COLUMN_STOCK: 'products.list.columnStock',
  COLUMN_VARIANT: 'products.list.columnVariant',
  COLUMN_ACTIONS: 'products.list.columnActions',
  NEW_VARIANT: 'products.list.newVariant',
  BULK_SELECTED: 'products.list.bulkSelected',
  BULK_ACTIVATE: 'products.list.bulkActivate',
  BULK_ARCHIVE: 'products.list.bulkArchive',
  BULK_DELETE: 'products.list.bulkDelete',
  BULK_DELETE_CONFIRM: 'products.list.bulkDeleteConfirm',
  BULK_CANCEL: 'products.list.bulkCancel',
} as const;

/**
 * Detail Message Keys
 *
 * Translation keys for the admin product detail page.
 */
export const PRODUCT_DETAIL_MESSAGES = {
  IMAGES_TITLE: 'products.detail.imagesTitle',
  EDIT_IMAGES: 'products.detail.editImages',
  TAB_VARIANTS: 'products.detail.tabVariants',
  // Admin detail page — ProductDetailsCard
  DETAILS_CARD_TITLE: 'products.detail.detailsCardTitle',
  PRODUCT_ACTIVITY_TITLE: 'products.detail.productActivityTitle',
  VARIANT_ACTIVITY_TITLE: 'products.detail.variantActivityTitle',
  TOTAL_STOCK: 'products.detail.totalStock',
  IDENTITY_TITLE: 'products.detail.identityTitle',
  VARIANTS_PRICING_TITLE: 'products.detail.variantsPricingTitle',
  CATEGORIES_TAGS_TITLE: 'products.detail.categoriesTagsTitle',
  CATEGORIES: 'products.detail.categories',
  NO_CATEGORIES: 'products.detail.noCategories',
  TAGS: 'products.detail.tags',
  NO_TAGS: 'products.detail.noTags',
  TRACKED: 'products.detail.tracked',
  NOT_TRACKED: 'products.detail.notTracked',
  INACTIVE: 'products.detail.inactive',
  YES: 'products.detail.yes',
  NO: 'products.detail.no',
  // Info panel — config/type rows
  TRACK_INVENTORY: 'products.detail.trackInventory',
  ALLOW_PROMOTIONS: 'products.detail.allowPromotions',
  TYPE: 'products.detail.type',
  PHYSICAL: 'products.detail.physical',
  // Sections
  ATTRIBUTES_TITLE: 'products.detail.attributesTitle',
  PHYSICAL_DETAILS_TITLE: 'products.detail.physicalDetailsTitle',
  SEO_WEB_TITLE: 'products.detail.seoWebTitle',
  // Physical dimensions labels
  WEIGHT: 'products.detail.weight',
  HEIGHT: 'products.detail.height',
  WIDTH: 'products.detail.width',
  DEPTH: 'products.detail.depth',
  // SEO labels
  URL_SLUG: 'products.detail.urlSlug',
  SEO_TITLE: 'products.detail.seoTitle',
  SEO_DESCRIPTION: 'products.detail.seoDescription',
  COPY_SLUG_ARIA: 'products.detail.copySlugAria',
  NOT_CONFIGURED: 'products.detail.notConfigured',
} as const;

/**
 * Variant Detail Message Keys
 *
 * Translation keys for the admin variant detail page.
 */
export const VARIANT_DETAIL_MESSAGES = {
  DETAILS_CARD_TITLE: 'products.variantDetail.detailsCardTitle',
  ACTIONS_TITLE: 'products.variantDetail.actionsTitle',
  IDENTIFIERS_TITLE: 'products.variantDetail.identifiersTitle',
  NO_BARCODE: 'products.variantDetail.noBarcode',
  BARCODE_LABEL: 'products.variantDetail.barcodeLabel',
  ATTRIBUTES_TITLE: 'products.variantDetail.attributesTitle',
  INVENTORY_TITLE: 'products.variantDetail.inventoryTitle',
  TOTAL_STOCK_LABEL: 'products.variantDetail.totalStockLabel',
  TOTAL_STOCK_TOOLTIP: 'products.variantDetail.totalStockTooltip',
  BRANCHES_LABEL: 'products.variantDetail.branchesLabel',
  BRANCH_COLUMN: 'products.variantDetail.branchColumn',
  STATUS_COLUMN: 'products.variantDetail.statusColumn',
  STOCK_COLUMN: 'products.variantDetail.stockColumn',
  BRANCHES_TOOLTIP: 'products.variantDetail.branchesTooltip',
  LOW_STOCK_LABEL: 'products.variantDetail.lowStockLabel',
  LOW_STOCK_TOOLTIP: 'products.variantDetail.lowStockTooltip',
  OUT_OF_STOCK_LABEL: 'products.variantDetail.outOfStockLabel',
  OUT_OF_STOCK_TOOLTIP: 'products.variantDetail.outOfStockTooltip',
  STOCK_BY_BRANCH_TITLE: 'products.variantDetail.stockByBranchTitle',
  MAIN_BRANCH_BADGE: 'products.variantDetail.mainBranchBadge',
  NO_STOCK_IN_BRANCH: 'products.variantDetail.noStockInBranch',
  BRANCH_LOTS_GAP: 'products.variantDetail.branchLotsGap',
  BRANCH_LOTS_GAP_TOOLTIP: 'products.variantDetail.branchLotsGapTooltip',
  LOW_STOCK_THRESHOLD: 'products.variantDetail.lowStockThreshold',
  PARENT_PRODUCT_TITLE: 'products.variantDetail.parentProductTitle',
  VIEW_PRODUCT_BUTTON: 'products.variantDetail.viewProductButton',
  DELETE_BUTTON: 'products.variantDetail.deleteButton',
  DELETE_CONFIRM_TITLE: 'products.variantDetail.deleteConfirmTitle',
  DELETE_CONFIRM_DESCRIPTION: 'products.variantDetail.deleteConfirmDescription',
  DELETE_CANCEL: 'products.variantDetail.deleteCancel',
  DELETE_CONFIRM_ACTION: 'products.variantDetail.deleteConfirmAction',
  LAST_VARIANT_TITLE: 'products.variantDetail.lastVariantTitle',
  LAST_VARIANT_DESCRIPTION: 'products.variantDetail.lastVariantDescription',
  CONVERT_TO_SIMPLE_ACTION: 'products.variantDetail.convertToSimpleAction',
  DELETE_PRODUCT_BUTTON: 'products.variantDetail.deleteProductButton',
  DELETE_PRODUCT_TITLE: 'products.variantDetail.deleteProductTitle',
  DELETE_PRODUCT_DESCRIPTION: 'products.variantDetail.deleteProductDescription',
  SALE_EVENTS_NOTICE_VARIANT: 'products.variantDetail.saleEventsNoticeVariant',
  SALE_EVENTS_NOTICE_PRODUCT: 'products.variantDetail.saleEventsNoticeProduct',
  PHYSICAL_TITLE: 'products.variantDetail.physicalTitle',
  DIGITAL_TITLE: 'products.variantDetail.digitalTitle',
  NOT_SET: 'products.variantDetail.notSet',
  PRICING_TITLE: 'products.variantDetail.pricingTitle',
  PRICE_LABEL: 'products.variantDetail.priceLabel',
  COST_LABEL: 'products.variantDetail.costLabel',
  TOTAL_UNITS_LABEL: 'products.variantDetail.totalUnitsLabel',
  EDIT_BUTTON: 'products.variantDetail.editButton',
  TRANSFER_BUTTON: 'products.variantDetail.transferButton',
  EDIT_PRODUCT_BUTTON: 'products.variantDetail.editProductButton',
  ADD_VARIANT_BUTTON: 'products.variantDetail.addVariantButton',
  ADD_BATCH_BUTTON: 'store.productExpiry.actions.addBatch',
  BATCHES_TITLE: 'store.productExpiry.batchesTab',
} as const;

/**
 * Metadata Message Keys
 *
 * Translation keys for page titles and metadata fallbacks.
 */
export const PRODUCT_METADATA_MESSAGES = {
  PRODUCT_TITLE_FALLBACK: 'store.meta.products.title',
  VARIANT_TITLE_FALLBACK: 'store.meta.variants.title',
} as const;

/**
 * Combined PRODUCT_MESSAGES export
 *
 * Single object containing all product-related messages for easy import.
 */
export const PRODUCT_MESSAGES = {
  SUCCESS: PRODUCT_SUCCESS_MESSAGES,
  ERROR: PRODUCT_ERROR_MESSAGES,
  VALIDATION: PRODUCT_VALIDATION_MESSAGES,
  INVENTORY_STATUS: INVENTORY_STATUS_MESSAGES,
  PRODUCT_STATUS: PRODUCT_STATUS_MESSAGES,
  UI: PRODUCT_UI_MESSAGES,
  CARD_ROW: PRODUCT_CARD_ROW_MESSAGES,
  LIST: PRODUCT_LIST_MESSAGES,
  DETAIL: PRODUCT_DETAIL_MESSAGES,
  VARIANT_DETAIL: VARIANT_DETAIL_MESSAGES,
  METADATA: PRODUCT_METADATA_MESSAGES,
} as const;

/**
 * Variant Summary Message Keys
 *
 * Translation keys for the summary card at the top of the admin variant detail page.
 */
export const VARIANT_SUMMARY_MESSAGES = {
  TAG: 'products.variantSummary.tag',
  BRANCHES: 'products.variantSummary.branches',
  LOW_BRANCHES: 'products.variantSummary.lowBranches',
  OUT_BRANCHES: 'products.variantSummary.outBranches',
  MARGIN: 'products.variantSummary.margin',
  TOTAL_STOCK: 'products.variantSummary.totalStock',
} as const;

/**
 * Product Summary Message Keys
 *
 * Translation keys for the summary card at the top of the admin product detail page.
 */
export const PRODUCT_SUMMARY_MESSAGES = {
  TAG: 'products.productSummary.tag',
  CREATED: 'products.productSummary.created',
  VARIANTS: 'products.productSummary.variants',
  BRANCHES_WITH_STOCK: 'products.productSummary.branchesWithStock',
  EXPIRY_BADGE: 'products.productSummary.expiryBadge',
  // Tiles of the details card (the first and the third were the side card's)
  TILE_TOTAL_STOCK: 'products.pricingCard.totalStock',
  TILE_TOTAL_STOCK_TOOLTIP: 'products.pricingCard.totalStockTooltip',
  TILE_LOW_STOCK: 'products.productSummary.tileLowStock',
  TILE_LOW_STOCK_TOOLTIP: 'products.productSummary.tileLowStockTooltip',
  TILE_NO_STOCK: 'products.pricingCard.noStock',
  TILE_NO_STOCK_TOOLTIP: 'products.pricingCard.noStockTooltip',
  TILE_STOCK_VALUE: 'products.productSummary.tileStockValue',
  TILE_STOCK_VALUE_TOOLTIP: 'products.productSummary.tileStockValueTooltip',
  // Sales rows of the side card
  ROW_WEEK_UNITS: 'products.productSummary.rowWeekUnits',
  ROW_WEEK_REVENUE: 'products.productSummary.rowWeekRevenue',
  ROW_TOTAL_UNITS: 'products.productSummary.rowTotalUnits',
  ROW_TOTAL_REVENUE: 'products.productSummary.rowTotalRevenue',
} as const;
