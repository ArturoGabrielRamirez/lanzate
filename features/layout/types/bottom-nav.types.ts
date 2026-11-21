import type { ProfileSubNavLabels } from '@/features/profile/constants/profile-side-nav.constants';

export interface DefaultBottomNavLabels {
    home: string;
    newSale: string;
    stores: string;
    profile: string;
}

export interface DefaultFloatingNavLabels {
    home: string;
    stores: string;
    newSale: string;
    profile: string;
    /** Profile sections (the desktop top nav's tabs). */
    myOrders: string;
    settings: string;
    /** Profile side-nav links. */
    profileSubNav: ProfileSubNavLabels;
}
