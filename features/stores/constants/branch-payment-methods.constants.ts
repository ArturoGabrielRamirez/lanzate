export const PAYMENT_METHOD_VALIDATION_KEYS = {
    METHOD_REQUIRED: 'validation.branchPaymentMethod.method.required',
    METHOD_INVALID: 'validation.branchPaymentMethod.method.invalid',
    IS_ENABLED_REQUIRED: 'validation.branchPaymentMethod.isEnabled.required',
    LABEL_MAX: 'validation.branchPaymentMethod.label.max',
    SURCHARGE_TYPE_INVALID: 'validation.branchPaymentMethod.surchargeType.invalid',
    SURCHARGE_VALUE_MIN: 'validation.branchPaymentMethod.surchargeValue.min',
    SURCHARGE_VALUE_REQUIRED: 'validation.branchPaymentMethod.surchargeValue.required',
    BRANCH_ID_REQUIRED: 'validation.branchPaymentMethod.branchId.required',
    STORE_ID_REQUIRED: 'validation.branchPaymentMethod.storeId.required',
    METHODS_REQUIRED: 'validation.branchPaymentMethod.methods.required',
} as const;
