'use client';

import { Lock } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Text } from '@/features/global/components/typography/text/text';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { followUserAction } from '@/features/user-profile/actions/follow-user.action';
import type { PrivateProfileCardProps } from '@/features/user-profile/types';

export function PrivateProfileCard({
  profileUserId,
  username,
  isAuthenticated,
}: PrivateProfileCardProps) {
  const [isPending, startTransition] = useTransition();
  const t = useTranslations('userProfile.privateCard');
  const tMessages = useTranslations();

  function handleFollowRequest() {
    startTransition(async () => {
      const result = await followUserAction(profileUserId);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tMessages as unknown as (key: string) => string, t('requestError')));
      } else {
        toast.success(t('requestSuccess'));
      }
    });
  }

  return (
    <IndustrialCard grainy className="mx-auto mt-8 max-w-sm" contentClassName="items-center gap-4 px-6 py-10 text-center">
        <div className="flex h-14 w-14 items-center justify-center border border-border bg-muted">
          <Lock className="h-7 w-7 text-muted-foreground" aria-hidden />
        </div>

        <div className="flex flex-col gap-1.5">
          <h2 className="text-base font-semibold">{t('title')}</h2>
          <Text size="xs">
            {t('body')}
          </Text>
        </div>

        {isAuthenticated ? (
          <Button
            onClick={handleFollowRequest}
            disabled={isPending}
            isLoading={isPending}
            className="min-h-[44px] min-w-[44px]"
          >
            {t('sendRequestButton')}
          </Button>
        ) : (
          <Button asChild className="min-h-[44px] min-w-[44px]">
            <Link href={`/login?redirect=/u/${username}`}>
              {t('loginButton')}
            </Link>
          </Button>
        )}
    </IndustrialCard>
  );
}
