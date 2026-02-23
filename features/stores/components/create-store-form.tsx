"use client";

import { CreateStoreFormDialog } from "@/features/stores/components/create-store-form/create-store-form-dialog";
import { CreateStoreProvider } from "@/features/stores/components/create-store-form/create-store-provider";

/**
 * CreateStoreForm - Entry point for the store creation multi-step form
 * 
 * This component wraps the implementation with the necessary provider
 * and renders the dialog. It can be triggered by a custom button or 
 * controlled via context.
 */
export function CreateStoreForm({ trigger }: { trigger?: React.ReactNode }) {
  return (
    <CreateStoreProvider>
      <CreateStoreFormDialog trigger={trigger} />
    </CreateStoreProvider>
  );
}
