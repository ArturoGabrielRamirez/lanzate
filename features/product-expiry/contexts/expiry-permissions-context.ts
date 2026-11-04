import { createContext } from 'react';

import type { ExpiryPermissions } from '@/features/product-expiry/types/expiry-permissions.types';

/** Without a provider nobody can report or approve: a row drawn outside the pages that provide it offers nothing it could not do. */
export const ExpiryPermissionsContext = createContext<ExpiryPermissions>({ canReport: false, canApprove: false });
