'use client';

import { Globe, LayoutDashboard, Store } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { Item } from '@/features/global/components/item/item';
import WelcomeIllustration from '@/features/landing/assets/hero-section.svg';
import { ONBOARDING_IDS } from '@/features/onboarding/constants/onboarding-ids';
import { GuideDialog } from '@/features/onboarding/guides/components/guide-dialog';
import { GUIDE_IDS, GUIDE_PRIORITY } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { useFirstTimeGuide } from '@/features/onboarding/guides/hooks/use-first-time-guide';

/**
 * Welcome dialog of an account with no store (G1). It is mounted by the hero, so it only exists
 * when the store list loaded and is empty. Every way of closing it writes the "already seen" flag.
 */
export function DashboardWelcomeDialog() {
  const t = useTranslations('onboarding.guides');
  const { shouldShow, dismiss } = useFirstTimeGuide({
    guideId: GUIDE_IDS.welcomeDialog,
    eligible: true,
    overlay: true,
    priority: GUIDE_PRIORITY.welcomeDialog,
  });

  // Runs after the dialog closed (GuideDialog defers it). The hero button may be missing or
  // disabled (offline, plan limit): then there is nothing to open and the click does nothing.
  const openCreateStore = () => {
    document.getElementById(ONBOARDING_IDS.firstStoreButton)?.click();
  };

  const points = [
    { icon: <Globe />, label: t('welcome.point1Title'), hint: t('welcome.point1') },
    { icon: <Store />, label: t('welcome.point2Title'), hint: t('welcome.point2') },
    { icon: <LayoutDashboard />, label: t('welcome.point3Title'), hint: t('welcome.point3') },
  ];

  return (
    <GuideDialog
      open={shouldShow}
      onDismiss={dismiss}
      title={t('welcome.title')}
      description={t('welcome.body')}
      wide
      primaryAction={{ label: t('welcome.cta'), onClick: openCreateStore }}
      // Keep Radix from giving the focus back to the previous element: the store form opens next.
      onCloseAutoFocus={(event) => event.preventDefault()}
    >
      <div className="grid min-w-0 items-center gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Image src={WelcomeIllustration} alt="" aria-hidden="true" className="mx-auto h-auto w-1/2 sm:w-full" />
        <ul className="flex w-full flex-col">
          {points.map((point) => (
            <li key={point.label}>
              <Item
                variant="ghost"
                rounded="none"
                padding="sm"
                size="sm"
                icon={point.icon}
                iconVariant="primary"
                iconRounded="none"
                label={point.label}
                labelSize="md"
                description={point.hint}
                descriptionClassName="whitespace-normal overflow-visible"
              />
            </li>
          ))}
        </ul>
      </div>
    </GuideDialog>
  );
}
