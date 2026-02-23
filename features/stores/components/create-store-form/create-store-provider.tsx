"use client";

import { createContext, useState, useCallback, useContext } from "react";

import { useStep } from "@/features/global/hooks/use-step";
import { deepMerge } from "@/features/global/utils";
import {
    CREATE_STORE_TOTAL_STEPS,
    CREATE_STORE_INITIAL_VALUES,
} from "@/features/stores/constants/create-store-form";
import type {
    CreateStoreFormState,
    CreateStoreContextType,
    CreateStoreProviderProps,
    CreateStoreBasicInfo,
    CreateStoreContact,
    CreateStoreSettings,
    CreateStoreStepValidation,
} from "@/features/stores/types/create-store-form.types";

/**
 * Context for the create store form
 */
export const CreateStoreContext = createContext<CreateStoreContextType | null>(null);

/**
 * Hook for consuming the create store context
 */
export function useCreateStoreContext() {
    const context = useContext(CreateStoreContext);
    if (!context) {
        throw new Error("useCreateStoreContext must be used within a CreateStoreProvider");
    }
    return context;
}

/**
 * Provider component for the create store multi-step form
 */
export function CreateStoreProvider({
    children,
    initialValues: propInitialValues,
}: CreateStoreProviderProps) {
    // Merge initial values with prop overrides
    const [values, setValuesState] = useState<CreateStoreFormState>(() =>
        deepMerge<CreateStoreFormState>(CREATE_STORE_INITIAL_VALUES, propInitialValues || {})
    );

    // Step validation tracking
    const [isStepValid, setIsStepValid] = useState<CreateStoreStepValidation>({});

    // Step navigation using the useStep hook
    const [
        step,
        { setStep, goToNextStep, goToPrevStep, canGoToNextStep, canGoToPrevStep, reset: resetStep },
    ] = useStep(CREATE_STORE_TOTAL_STEPS);

    // Dialog state
    const [isOpen, setIsOpen] = useState(false);

    // Submitting state
    const [isSubmitting, setIsSubmitting] = useState(false);

    /**
     * Update form values with partial state
     */
    const setValues = useCallback((partial: Partial<CreateStoreFormState>) => {
        setValuesState(prev => deepMerge(prev, partial));
    }, []);

    /**
     * Update basic info step values
     */
    const setBasicInfo = useCallback((data: Partial<CreateStoreBasicInfo>) => {
        setValuesState(prev => ({
            ...prev,
            basicInfo: { ...prev.basicInfo, ...data },
        }));
    }, []);

    /**
     * Update contact step values
     */
    const setContact = useCallback((data: Partial<CreateStoreContact>) => {
        setValuesState(prev => ({
            ...prev,
            contact: { ...prev.contact, ...data },
        }));
    }, []);

    /**
     * Update settings step values
     */
    const setSettings = useCallback((data: Partial<CreateStoreSettings>) => {
        setValuesState(prev => ({
            ...prev,
            settings: { ...prev.settings, ...data },
        }));
    }, []);

    /**
     * Set validation state for a specific step
     */
    const setStepValid = useCallback((stepNumber: number, valid: boolean) => {
        setIsStepValid(prev => ({ ...prev, [stepNumber]: valid }));
    }, []);

    /**
     * Open the create store dialog
     */
    const openDialog = useCallback(() => {
        setIsOpen(true);
    }, []);

    /**
     * Close the create store dialog
     */
    const closeDialog = useCallback(() => {
        setIsOpen(false);
    }, []);

    /**
     * Reset form to initial values
     */
    const resetForm = useCallback(() => {
        setValuesState(deepMerge<CreateStoreFormState>(CREATE_STORE_INITIAL_VALUES, propInitialValues || {}));
        setIsStepValid({});
        resetStep();
        setIsSubmitting(false);
    }, [propInitialValues, resetStep]);

    const contextValue: CreateStoreContextType = {
        values,
        setValues,
        setBasicInfo,
        setContact,
        setSettings,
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
        <CreateStoreContext.Provider value={contextValue}>
            {children}
        </CreateStoreContext.Provider>
    );
}
