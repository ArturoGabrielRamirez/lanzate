/**
 * Profile component type definitions
 */

import type { UserWithStores } from '@/features/auth/types';

import type { ReactNode } from 'react';

export type { NavBtn } from '@/features/global/types/sidebar-nav.types';

export interface ProfileBottomNavLabels {
  back: string;
  myProfile: string;
  billing: string;
  security: string;
  settings: string;
}

export interface ProfileSegmentConfig {
  title: string;
  label: string;
}

export interface ProfileHeaderVisualProps {
  user: UserWithStores;
}

export interface SecurityPageProps {
  params: Promise<{ locale: string }>;
}

export interface ProfilePageBlueprintFrameProps {
  children: ReactNode;
}
