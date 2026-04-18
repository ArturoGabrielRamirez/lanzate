"use client";

import { createMultiStepFormProvider } from "@/features/global/multi-step-form/factories";
import { CREATE_BRANCH_INITIAL_VALUES } from "@/features/stores/constants/create-branch-form";
import type { CreateBranchFormState } from "@/features/stores/types/create-branch-form.types";

export const {
    Provider: EditBranchPaymentMethodsProvider,
    useContext: useEditBranchPaymentMethodsContext,
} = createMultiStepFormProvider<CreateBranchFormState>({
    initialValues: CREATE_BRANCH_INITIAL_VALUES,
    totalSteps: 1,
    displayName: "PaymentMethodsEditDialog",
});
