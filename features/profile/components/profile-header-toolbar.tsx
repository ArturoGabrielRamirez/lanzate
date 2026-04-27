"use client";

import { useEffect, useRef } from "react";
import {
  ArrowLeft,
  MoreHorizontal,
  Settings,
  User,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { EditProfileDialog } from "@/features/auth/components/edit-profile-dialog";
import { Button } from "@/features/global/components/button/button";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import type { ProfileHeaderToolbarProps } from "@/features/profile/types";
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerTrigger,
  DropDrawerGroup,
  DropDrawerSeparator,
} from "@/features/shadcn/components/ui/dropdrawer";
import { useRouter } from "@/i18n/navigation";

/**
 * ProfileHeaderToolbar - Toolbar with actions for the profile header
 *
 * Provides navigation (go back) and more options.
 * Responsive: Desktop shows separate buttons, Mobile shows DropDrawer only.
 */
export function ProfileHeaderToolbar({ email }: ProfileHeaderToolbarProps) {
  const router = useRouter();
  const isMobile = useIsMobile();
  const t = useTranslations('profile.toolbar');
  const editTriggerRef = useRef<HTMLButtonElement>(null);

  // E shortcut — open edit profile dialog via button ref click
  useEffect(() => {
    const handler = () => editTriggerRef.current?.click()
    document.addEventListener('shortcuts:profile:edit', handler)
    return () => document.removeEventListener('shortcuts:profile:edit', handler)
  }, [])

  const handleGoBack = () => {
    router.back();
  };

  return (
    <div className="flex items-center gap-2 justify-end container mx-auto mt-auto opacity-50 group-hover:opacity-100 transition-opacity">
      {/* Desktop: all actions as inline icon buttons */}
      {!isMobile && (
        <>
          <Button
            variant="outline"
            size="icon"
            onClick={handleGoBack}
            aria-label={t('back')}
            tooltip={t('back')}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <EditProfileDialog
            email={email}
            trigger={
              <Button ref={editTriggerRef} variant="outline" size="icon" aria-label={t('editProfile')} tooltip={t('editProfile')} shortcutKey="E">
                <User className="h-4 w-4" />
              </Button>
            }
          />
          <Button variant="outline" size="icon" aria-label={t('settings')} tooltip={t('settings')} disabled>
            <Settings className="h-4 w-4" />
          </Button>
        </>
      )}

      {/* Mobile: only the three-dots trigger, all actions inside the drawer */}
      {isMobile && (
        <DropDrawer>
          <DropDrawerTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              aria-label={t('moreOptions')}
              noTooltip
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropDrawerTrigger>
          <DropDrawerContent>
            <DropDrawerGroup>
              <DropDrawerItem onClick={handleGoBack}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                {t('back')}
              </DropDrawerItem>
            </DropDrawerGroup>
            <DropDrawerSeparator />
            <DropDrawerGroup>
              <EditProfileDialog
                email={email}
                trigger={
                  <DropDrawerItem>
                    <User className="h-4 w-4 mr-2" />
                    {t('editProfile')}
                  </DropDrawerItem>
                }
              />
              <DropDrawerItem disabled>
                <Settings className="h-4 w-4 mr-2" />
                {t('settings')}
              </DropDrawerItem>
            </DropDrawerGroup>
          </DropDrawerContent>
        </DropDrawer>
      )}
    </div>
  );
}
