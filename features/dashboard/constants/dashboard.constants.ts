import type { DashboardMode } from '@/features/dashboard/types';

/** Animation delay (in seconds) for the dashboard header entrance animation. */
export const DASHBOARD_HEADER_ANIMATION_DELAY = 0.15;

/** Default number of skeleton cards to render in the store stats skeleton loader. */
export const DASHBOARD_SKELETON_CARD_COUNT = 3;

export const DASHBOARD_MODES: DashboardMode[] = ['selling', 'buying'];
