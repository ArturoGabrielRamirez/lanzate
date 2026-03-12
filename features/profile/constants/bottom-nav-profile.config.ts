import {
  ArrowLeft01Icon,
  CreditCardIcon,
  Notification01Icon,
  ShieldKeyIcon,
  UserEdit01Icon,
} from "@hugeicons/core-free-icons";

import type { BottomNavConfig } from "@/features/global/types/bottom-nav.types";

export interface ProfileBottomNavLabels {
  back: string;
  myProfile: string;
  billing: string;
  security: string;
  notifications: string;
}

interface BuildProfileNavConfigOptions {
  goBack?: () => void;
  labels: ProfileBottomNavLabels;
}

export function buildProfileNavConfig(
  profileBase: string,
  segment: string,
  options: BuildProfileNavConfigOptions
): BottomNavConfig {
  const { goBack, labels } = options;

  return {
    primaryItems: [
      ...(goBack
        ? [
            {
              id: "profile-back",
              icon: ArrowLeft01Icon,
              label: labels.back,
              hideLabel: true,
              onClick: goBack,
            },
          ]
        : []),
      {
        id: "profile-home",
        icon: UserEdit01Icon,
        label: labels.myProfile,
        href: profileBase,
        active: segment === "",
      },
      {
        id: "profile-billing",
        icon: CreditCardIcon,
        label: labels.billing,
        href: `${profileBase}/billing`,
        active: segment === "billing",
      },
      {
        id: "profile-security",
        icon: ShieldKeyIcon,
        label: labels.security,
        href: `${profileBase}/security`,
        active: segment === "security",
      },
      {
        id: "profile-notifications",
        icon: Notification01Icon,
        label: labels.notifications,
        href: `${profileBase}/notifications`,
        active: segment === "notifications",
      },
    ],
  };
}
