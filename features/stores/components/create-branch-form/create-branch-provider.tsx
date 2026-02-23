"use client";

import { createContext, useState, useCallback, useContext } from "react";

import { useStep } from "@/features/global/hooks/use-step";
import { deepMerge } from "@/features/global/utils";
import {
    CREATE_BRANCH_TOTAL_STEPS,
    CREATE_BRANCH_INITIAL_VALUES,
} from "@/features/stores/constants/create-branch-form";
import type { OpeningHours } from "@/features/stores/types/branch";
import type {
    CreateBranchFormState,
    CreateBranchContextType,
    CreateBranchProviderProps,
    CreateBranchBasicInfo,
    CreateBranchContact,
    CreateBranchAddress,
    CreateBranchInventory,
    CreateBranchStepValidation,
} from "@/features/stores/types/create-branch-form.types";

/**
 * Context for the create branch form
 */
export const CreateBranchContext = createContext<CreateBranchContextType | null>(null);

/**
 * Hook for consuming the create branch context
 */
export function useCreateBranchContext() {
    const context = useContext(CreateBranchContext);
    if (!context) {
        throw new Error("useCreateBranchContext must be used within a CreateBranchProvider");
    }
    return context;
}

/**
 * Provider component for the create branch multi-step form
 */
export function CreateBranchProvider({
    children,
    initialValues: propInitialValues,
}: CreateBranchProviderProps) {
    // Merge initial values with prop overrides
    const [values, setValuesState] = useState<CreateBranchFormState>(() =>
        deepMerge<CreateBranchFormState>(CREATE_BRANCH_INITIAL_VALUES, propInitialValues || {})
    );

    // Step validation tracking
    const [isStepValid, setIsStepValid] = useState<CreateBranchStepValidation>({});

    // Step navigation using the useStep hook
    const [
        step,
        { setStep, goToNextStep, goToPrevStep, canGoToNextStep, canGoToPrevStep, reset: resetStep },
    ] = useStep(CREATE_BRANCH_TOTAL_STEPS);

    // Dialog state
    const [isOpen, setIsOpen] = useState(false);

    // Submitting state
    const [isSubmitting, setIsSubmitting] = useState(false);

    /**
     * Update form values with partial state
     */
    const setValues = useCallback((partial: Partial<CreateBranchFormState>) => {
        setValuesState(prev => deepMerge(prev, partial));
    }, []);

    /**
     * Update basic info step values
     */
    const setBasicInfo = useCallback((data: Partial<CreateBranchBasicInfo>) => {
        setValuesState(prev => ({
            ...prev,
            basicInfo: { ...prev.basicInfo, ...data },
        }));
    }, []);

    /**
     * Update contact step values
     */
    const setContact = useCallback((data: Partial<CreateBranchContact>) => {
        setValuesState(prev => ({
            ...prev,
            contact: { ...prev.contact, ...data },
        }));
    }, []);

    /**
     * Update address step values
     */
    const setAddress = useCallback((data: Partial<CreateBranchAddress>) => {
        setValuesState(prev => ({
            ...prev,
            address: { ...prev.address, ...data },
        }));
    }, []);

    /**
     * Update inventory step values
     */
    const setInventory = useCallback((data: Partial<CreateBranchInventory>) => {
        setValuesState(prev => ({
            ...prev,
            inventory: { ...prev.inventory, ...data },
        }));
    }, []);

    /**
     * Update opening hours
     */
    const setOpeningHours = useCallback((data: OpeningHours) => {
        setValuesState(prev => ({
            ...prev,
            openingHours: data,
        }));
    }, []);

    /**
     * Set validation state for a specific step
     */
    const setStepValid = useCallback((stepNumber: number, valid: boolean) => {
        setIsStepValid(prev => ({ ...prev, [stepNumber]: valid }));
    }, []);

    /**
     * Open the create branch dialog
     */
    const openDialog = useCallback(() => {
        setIsOpen(true);
    }, []);

    /**
     * Close the create branch dialog
     */
    const closeDialog = useCallback(() => {
        setIsOpen(false);
    }, []);

    /**
     * Reset form to initial values
     */
    const resetForm = useCallback(() => {
        setValuesState(deepMerge<CreateBranchFormState>(CREATE_BRANCH_INITIAL_VALUES, propInitialValues || {}));
        setIsStepValid({});
        resetStep();
        setIsSubmitting(false);
    }, [propInitialValues, resetStep]);

    const contextValue: CreateBranchContextType = {
        values,
        setValues,
        setBasicInfo,
        setContact,
        setAddress,
        setInventory,
        setOpeningHours,
        isStepValid,
        setStepValid,
        step,
        setStep,
        goToNextStep,
        goToPrevStep,
        canGoToNextStep,
        canGoToPrevStep,
        isOpen,
        openDialog,
        closeDialog,
        resetForm,
        isSubmitting,
        setIsSubmitting,
    };

    return (
        <CreateBranchContext.Provider value={contextValue}>
            {children}
        </CreateBranchContext.Provider>
    );
}
