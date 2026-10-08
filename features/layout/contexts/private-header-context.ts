import { createContext } from 'react';

import type { PrivateHeaderContextValue } from '@/features/layout/types/private-header.types';

export const PrivateHeaderContext = createContext<PrivateHeaderContextValue | null>(null);
