import { createContext } from 'react';

import type { ExpiryPermissionsContextValue } from '@/features/product-expiry/types/expiry-permissions.types';

/** Without a provider nobody can report or approve: a row drawn outside the pages that provide it offers nothing it could not do. */
export const ExpiryPermissionsContext = createContext<ExpiryPermissionsContextValue>({
  canReport: false,
  canApprove: false,
  currentUserId: null,
});
