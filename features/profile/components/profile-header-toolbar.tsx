"use client";

import {
  ArrowLeft,
  Camera,
  MoreHorizontal,
  Settings,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import type { ProfileHeaderToolbarProps } from "@/features/profile/types/profile-header-toolbar.types";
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
 * Provides navigation (go back), the cover edit (the same place and look as the store header's
 * toolbar) and more options.
 * Responsive: Desktop shows separate buttons, Mobile shows DropDrawer only.
 */
export function ProfileHeaderToolbar({ onEditCover }: ProfileHeaderToolbarProps) {
  const router = useRouter();
  const isMobile = useIsMobile();
  const t = useTranslations('profile.toolbar');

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
          {onEditCover && (
            <Button
              variant="default"
              size="icon"
              onClick={onEditCover}
              aria-label={t('editCover')}
              tooltip={t('editCover')}
            >
              <Camera className="h-4 w-4" />
            </Button>
          )}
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
          <DropDrawerContent title={t('moreOptions')} description={t('moreOptionsHelp')}>
            <DropDrawerGroup>
              <DropDrawerItem onClick={handleGoBack}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                {t('back')}
              </DropDrawerItem>
            </DropDrawerGroup>
            <DropDrawerSeparator />
            <DropDrawerGroup>
              {onEditCover && (
                <DropDrawerItem onClick={onEditCover}>
                  <Camera className="h-4 w-4 mr-2" />
                  {t('editCover')}
                </DropDrawerItem>
              )}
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
