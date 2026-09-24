'use client';

import { useContext } from 'react';

import { GLOBAL_ERROR_MESSAGES } from '@/features/global/constants/messages';
import { PrivateHeaderContext } from '@/features/layout/contexts/private-header-context';
import type { PrivateHeaderContextValue } from '@/features/layout/types/private-header.types';

export function usePrivateHeader(): PrivateHeaderContextValue {
  const context = useContext(PrivateHeaderContext);
  if (!context) {
    throw new Error(GLOBAL_ERROR_MESSAGES.HOOK_MISUSE_PRIVATE_HEADER);
  }
  return context;
}
