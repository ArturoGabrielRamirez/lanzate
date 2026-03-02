/**
 * Profile component type definitions
 */

import type { UserWithStores } from '@/features/auth/types';

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ProfileHeaderBarProps {}

export interface ProfileHeaderVisualProps {
  user: UserWithStores;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ProfileHeaderToolbarProps {}
