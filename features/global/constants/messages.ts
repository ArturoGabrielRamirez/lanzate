/**
 * Global message keys
 *
 * Shared translation keys for common error cases and infrastructure-level messages.
 */

export const GLOBAL_ERROR_MESSAGES = {
  VALIDATION_FAILED: "global.errors.validationFailed",
  INVALID_DATA: "global.errors.invalidData",
  UNEXPECTED: "global.errors.unexpected",
  STEP_NOT_VALID: "global.errors.stepNotValid",
  HOOK_MISUSE_BOTTOM_NAV: "global.errors.hookMisuseBottomNav",
  HOOK_MISUSE_PRIVATE_HEADER: "global.errors.hookMisusePrivateHeader",
  HOOK_MISUSE_STORE_PAGE_HEADER: "global.errors.hookMisuseStorePageHeader",
  HOOK_MISUSE_SECTION_SIDEBAR: "global.errors.hookMisuseSectionSidebar",
} as const;

export const GLOBAL_PRISMA_MESSAGES = {
  UNIQUE_CONSTRAINT: "global.prisma.uniqueConstraint",
  RECORD_NOT_FOUND: "global.prisma.recordNotFound",
  FOREIGN_KEY_VIOLATION: "global.prisma.foreignKeyViolation",
  REQUIRED_RELATION_VIOLATION: "global.prisma.requiredRelationViolation",
  VALUE_TOO_LONG: "global.prisma.valueTooLong",
  RELATED_RECORD_MISSING: "global.prisma.relatedRecordMissing",
  OPERATION_FAILED: "global.prisma.operationFailed",
} as const;

export const GLOBAL_MEDIA_MESSAGES = {
  MISSING_PARAMS: "global.media.missingParams",
  INVALID_UPLOAD_TYPE: "global.media.invalidUploadType",
  UPLOAD_FAILED: "global.media.uploadFailed",
  UPLOAD_SUCCESS: "global.media.uploadSuccess",
  LIST_FAILED: "global.media.listFailed",
  LIST_SUCCESS: "global.media.listSuccess",
  INVALID_URL: "global.media.invalidUrl",
  PERMISSION_DENIED: "global.media.permissionDenied",
  DELETE_FAILED: "global.media.deleteFailed",
  DELETE_SUCCESS: "global.media.deleteSuccess",
} as const;

export const GLOBAL_MEDIA_VALIDATION_MESSAGES = {
  UPLOAD_TYPE_INVALID: "global.mediaValidation.uploadTypeInvalid",
  FILE_REQUIRED: "global.mediaValidation.fileRequired",
  FILE_TOO_LARGE: "global.mediaValidation.fileTooLarge",
  FILE_TYPE_INVALID: "global.mediaValidation.fileTypeInvalid",
  IMAGE_MIN_WIDTH: "global.mediaValidation.imageMinWidth",
  IMAGE_MIN_HEIGHT: "global.mediaValidation.imageMinHeight",
  IMAGE_TOO_LARGE: "global.mediaValidation.imageTooLarge",
  IMAGE_READ_FAILED: "global.mediaValidation.imageReadFailed",
} as const;

export const GLOBAL_MEDIA_PROCESSING_MESSAGES = {
  IMAGE_READ_FAILED: "global.mediaProcessing.imageReadFailed",
  FILE_READ_FAILED: "global.mediaProcessing.fileReadFailed",
  CANVAS_CONTEXT_FAILED: "global.mediaProcessing.canvasContextFailed",
  IMAGE_PROCESS_FAILED: "global.mediaProcessing.imageProcessFailed",
  IMAGE_LOAD_FAILED: "global.mediaProcessing.imageLoadFailed",
} as const;
