import * as yup from 'yup';

export const BRANCH_STOCK_RESOLUTION_VALIDATION_KEYS = {
    TYPE_REQUIRED: 'validation.branchStockResolution.type.required',
    TYPE_INVALID: 'validation.branchStockResolution.type.invalid',
    DESTINATION_BRANCH_ID_REQUIRED: 'validation.branchStockResolution.destinationBranchId.required',
} as const;

/**
 * Runtime counterpart of BranchStockResolutionInput (features/stores/types/branch.ts),
 * which is TS-only and never validated — a `type` outside 'transfer'/'discard' used to
 * bypass STOCK_RESOLUTION_REQUIRED silently, archiving the branch with real stock
 * still orphaned on it (docs/branch-delete.md #84).
 */
export const stockResolutionSchema = yup.object({
    type: yup
        .string()
        .oneOf(['transfer', 'discard'] as const, BRANCH_STOCK_RESOLUTION_VALIDATION_KEYS.TYPE_INVALID)
        .required(BRANCH_STOCK_RESOLUTION_VALIDATION_KEYS.TYPE_REQUIRED),
    destinationBranchId: yup
        .string()
        .when('type', {
            is: 'transfer',
            then: (schema) => schema.required(BRANCH_STOCK_RESOLUTION_VALIDATION_KEYS.DESTINATION_BRANCH_ID_REQUIRED),
            otherwise: (schema) => schema.strip(),
        }),
});

export type StockResolutionSchemaInput = yup.InferType<typeof stockResolutionSchema>;
