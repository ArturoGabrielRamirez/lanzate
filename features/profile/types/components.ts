/**
 * Profile component type definitions
 */

import type { UserWithStores } from '@/features/auth/types';

export interface ProfileHeaderVisualProps {
  user: UserWithStores;
}

export interface NavBtn {
  icon: React.ReactNode;
  label: string;
  href: string;
  active?: boolean;
}
