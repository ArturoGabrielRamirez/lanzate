"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { useBottomNav } from "@/features/global/hooks/use-bottom-nav";
import { PROFILE_LEADING_SLASH_REGEX } from "@/features/profile/constants";
import { buildProfileNavConfig } from "@/features/profile/constants/bottom-nav-profile.config";
import { usePathname, useRouter } from "@/i18n/navigation";

export function ProfileBottomNavRegistrar() {
  const { setOverrideConfig } = useBottomNav();
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("profile.bottomNav");

  const profileBase = pathname.split("/profile")[0] + "/profile";
  const afterBase = pathname.split("/profile")[1] ?? "";
  const segment = afterBase.replace(PROFILE_LEADING_SLASH_REGEX, "").split("/")[0] ?? "";

  useEffect(() => {
    setOverrideConfig(
      buildProfileNavConfig(profileBase, segment, {
        goBack: () => router.back(),
        labels: {
          back: t("back"),
          myProfile: t("myProfile"),
          billing: t("billing"),
          security: t("security"),
          notifications: t("notifications"),
        },
      })
    );
    return () => setOverrideConfig(null);
  }, [profileBase, segment, setOverrideConfig, router, t]);

  return null;
}
