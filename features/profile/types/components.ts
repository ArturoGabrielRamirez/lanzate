/**
 * Profile component type definitions
 */

import type { UserWithStores } from '@/features/auth/types';

export type { NavBtn } from '@/features/global/types/sidebar-nav.types';

export interface ProfileHeaderVisualProps {
  user: UserWithStores;
}

export interface ProfileHeaderToolbarProps {
  email: string;
}
