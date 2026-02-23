/**
 * Create Branch Form Components Index
 */

export {
    CreateBranchProvider,
    CreateBranchContext,
    useCreateBranchContext,
} from '@/features/stores/components/create-branch-form/create-branch-provider';

export { CreateBranchForm } from '@/features/stores/components/create-branch-form/create-branch-form';
export { CreateBranchFormDialog } from '@/features/stores/components/create-branch-form/create-branch-form-dialog';
export { CreateBranchFormContent } from '@/features/stores/components/create-branch-form/create-branch-form-content';
export { CustomStepIndicator, STEP_CONFIGS } from '@/features/stores/components/create-branch-form/custom-step-indicator';

// Step components
export {
    BasicInfoStep,
    ContactStep,
    AddressStep,
    InventoryStep,
} from '@/features/stores/components/create-branch-form/steps';
