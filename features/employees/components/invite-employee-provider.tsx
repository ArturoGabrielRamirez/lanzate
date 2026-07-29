'use client';

/**
 * InviteEmployeeProvider
 *
 * Context provider that controls the open state of the InviteEmployeeDialog.
 * Allows the sidebar quick action to trigger the dialog from outside the page.
 */

import { createContext, useContext, useState } from 'react';

interface InviteEmployeeContextType {
  isOpen: boolean;
  openDialog: () => void;
  closeDialog: () => void;
}

const InviteEmployeeContext = createContext<InviteEmployeeContextType | undefined>(undefined);

export function InviteEmployeeProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <InviteEmployeeContext.Provider
      value={{
        isOpen,
        openDialog: () => setIsOpen(true),
        closeDialog: () => setIsOpen(false),
      }}
    >
      {children}
    </InviteEmployeeContext.Provider>
  );
}

export function useInviteEmployeeContext() {
  const ctx = useContext(InviteEmployeeContext);
  if (!ctx) {
    throw new Error('useInviteEmployeeContext must be used within InviteEmployeeProvider');
  }
  return ctx;
}
