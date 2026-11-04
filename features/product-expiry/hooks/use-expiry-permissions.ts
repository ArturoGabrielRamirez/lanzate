import { useContext } from 'react';

import { ExpiryPermissionsContext } from '@/features/product-expiry/contexts/expiry-permissions-context';

export const useExpiryPermissions = () => useContext(ExpiryPermissionsContext);
