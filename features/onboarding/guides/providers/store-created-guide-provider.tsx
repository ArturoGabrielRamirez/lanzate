'use client';

import { ExternalLink, Globe, MapPin } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { CopyButton } from '@/features/global/components/button/copy-button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Item } from '@/features/global/components/item/item';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import {
  GUIDE_IDS,
  GUIDE_PRIORITY,
  STORE_CREATED_RELEASE_TIMEOUT_MS,
  guideStorageId,
} from '@/features/onboarding/guides/constants/guide-ids.constants';
import { useGuideManager } from '@/features/onboarding/guides/providers/guide-manager-provider';
import type {
  StoreCreatedGuideContextValue,
  StoreCreatedInfo,
} from '@/features/onboarding/guides/types/guides.types';
import { markOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';
import { usePathname } from '@/i18n/navigation';

import type { ReactNode } from 'react';

/** Outside the provider the functions do nothing: a loose form in a test must not break. */
const INERT_VALUE: StoreCreatedGuideContextValue = {
  reserveStoreCreated: () => {},
  cancelStoreCreated: () => {},
  showStoreCreated: () => {},
  releaseOnNavigation: () => {},
};

const StoreCreatedGuideContext = createContext<StoreCreatedGuideContextValue>(INERT_VALUE);

/**
 * "Your store is ready" screen of the first store (G2 + G7). It lives in the shell, not inside the
 * create-store dialog: creating the store revalidates the dashboard, which unmounts the hero and
 * anything it mounted. It takes the turn in the guide manager with the highest priority, and the
 * caller reserves that turn BEFORE creating the store, so a tour that becomes eligible with the
 * revalidation cannot start on top of it.
 */
export function StoreCreatedGuideProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('onboarding.guides.storeCreated');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const { userId } = useContext(OnboardingUserContext);
  const { claim, release } = useGuideManager();

  const goButtonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  // Kept after closing so the text does not empty out during the close animation.
  const [store, setStore] = useState<StoreCreatedInfo | null>(null);

  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  // Route the deferred release is waiting to leave (null = no deferred release pending).
  const leaveFromRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  /** Every way of letting go of the turn goes through here, so the timer never outlives it. */
  const releaseTurn = useCallback(() => {
    clearTimer();
    leaveFromRef.current = null;
    release(GUIDE_IDS.storeCreated);
  }, [clearTimer, release]);

  const reserveStoreCreated = useCallback(() => {
    claim(GUIDE_IDS.storeCreated, GUIDE_PRIORITY.storeCreated);
  }, [claim]);

  const cancelStoreCreated = releaseTurn;

  const showStoreCreated = useCallback(
    (info: StoreCreatedInfo) => {
      claim(GUIDE_IDS.storeCreated, GUIDE_PRIORITY.storeCreated);
      setStore(info);
      setOpen(true);
    },
    [claim],
  );

  const releaseOnNavigation = useCallback(() => {
    clearTimer();
    leaveFromRef.current = pathnameRef.current;
    // Safety net: if the route never changes (the push failed), let go anyway.
    timerRef.current = setTimeout(releaseTurn, STORE_CREATED_RELEASE_TIMEOUT_MS);
  }, [clearTimer, releaseTurn]);

  // The route changed from the one the deferred release was waiting to leave.
  useEffect(() => {
    if (leaveFromRef.current !== null && pathname !== leaveFromRef.current) releaseTurn();
  }, [pathname, releaseTurn]);

  useEffect(() => clearTimer, [clearTimer]);

  const markSeen = useCallback(() => {
    markOnboardingCompleted(guideStorageId(GUIDE_IDS.storeCreated), userId);
  }, [userId]);

  // Esc, the X or a click outside: mark, close and give the turn back right away (no navigation).
  const handleClose = useCallback(() => {
    markSeen();
    setOpen(false);
    releaseTurn();
  }, [markSeen, releaseTurn]);

  // "Manage my store": the turn is NOT released now, only once the route changes (or after 10 s).
  const handleGo = useCallback(() => {
    if (!store) return;
    markSeen();
    setOpen(false);
    router.push(`/${locale}/stores/${store.subdomain}`);
    releaseOnNavigation();
  }, [store, markSeen, router, locale, releaseOnNavigation]);

  const value = useMemo(
    () => ({ reserveStoreCreated, cancelStoreCreated, showStoreCreated, releaseOnNavigation }),
    [reserveStoreCreated, cancelStoreCreated, showStoreCreated, releaseOnNavigation],
  );

  const host = store ? `${store.subdomain}.lanzate.app` : '';
  const storeUrl = `https://${host}`;

  return (
    <StoreCreatedGuideContext.Provider value={value}>
      {children}
      <Dialog responsive="drawer-mobile" open={open} onOpenChange={(next) => (next ? undefined : handleClose())}>
        <DialogContent
          className="sm:max-w-md"
          onOpenAutoFocus={(event) => {
            // The first focusable is "Copy link", whose tooltip opens on focus and eats the first Esc.
            event.preventDefault();
            goButtonRef.current?.focus();
          }}
        >
          <DialogHeader className="max-sm:mb-4">
            <DialogTitle>{t('title', { name: store?.name ?? '' })}</DialogTitle>
            <DialogDescription>{t('created', { name: store?.name ?? '' })}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <ul className="flex min-w-0 flex-col gap-2">
              <li>
                <Item
                  variant="ghost"
                  rounded="none"
                  padding="sm"
                  size="sm"
                  icon={<Globe />}
                  iconVariant="primary"
                  iconRounded="none"
                  label={t('onlineTitle')}
                  labelSize="md"
                  description={t('online', { url: host })}
                  descriptionClassName="whitespace-normal overflow-visible break-all"
                  suffix={
                    <CopyButton
                      value={storeUrl}
                      size="icon"
                      variant="outline"
                      copiedVariant="default"
                      tooltip={t('copy')}
                      aria-label={t('copy')}
                    />
                  }
                />
              </li>
              <li>
                <Item
                  variant="ghost"
                  rounded="none"
                  padding="sm"
                  size="sm"
                  icon={<MapPin />}
                  iconVariant="primary"
                  iconRounded="none"
                  label={t('nextTitle')}
                  labelSize="md"
                  description={t('next')}
                  descriptionClassName="whitespace-normal overflow-visible"
                />
              </li>
            </ul>
            <DialogFooter
              start={
                <Button asChild variant="outline">
                  <a href={storeUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink />
                    {t('view')}
                  </a>
                </Button>
              }
            >
              <Button ref={goButtonRef} type="button" onClick={handleGo}>
                {t('go')}
              </Button>
            </DialogFooter>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </StoreCreatedGuideContext.Provider>
  );
}

export function useStoreCreatedGuide(): StoreCreatedGuideContextValue {
  return useContext(StoreCreatedGuideContext);
}
