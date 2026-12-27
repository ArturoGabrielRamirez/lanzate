import { CalendarPlus, Fingerprint, LogIn, Mail } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { AccountDetailsSectionProps } from '@/features/auth/types/components';
import { Badge } from '@/features/global/components/badge/badge';
import { CopyButton } from '@/features/global/components/button/copy-button';
import { Item } from '@/features/global/components/item/item';
import { SettingsSection } from '@/features/global/components/settings-section';
import { Text } from '@/features/global/components/typography/text/text';
import { formatDisplayDate, formatDisplayDateTime } from '@/features/global/utils';

/**
 * Read-only facts of the account (email and whether it is verified, user id, creation and last
 * sign-in dates) on the industrial settings frame.
 */
export function AccountDetailsSection({ email, emailVerified, userId, createdAt, lastSignInAt }: AccountDetailsSectionProps) {
  const t = useTranslations('auth.accountDetails');

  return (
    <SettingsSection tag={t('tag')} title={t('title')} description={t('description')}>
      <Item
        variant="ghost"
        rounded="none"
        padding="none"
        size="sm"
        icon={<Mail />}
        iconVariant="primary" iconSize="xs" iconRounded="control"
        label={t('email')}
        description={email}
        suffix={
          <Badge variant={emailVerified ? 'success' : 'warning'}>
            {emailVerified ? t('emailVerified') : t('emailUnverified')}
          </Badge>
        }
      />
      <Item
        variant="ghost"
        rounded="none"
        padding="none"
        size="sm"
        icon={<Fingerprint />}
        iconVariant="primary" iconSize="xs" iconRounded="control"
        label={t('userId')}
        description={userId}
        descriptionClassName="font-mono"
        suffix={<CopyButton value={userId} variant="outline" size="icon-xs" aria-label={t('copyUserId')} />}
      />
      <Item
        variant="ghost"
        rounded="none"
        padding="none"
        size="sm"
        icon={<CalendarPlus />}
        iconVariant="primary" iconSize="xs" iconRounded="control"
        label={t('createdAt')}
        suffix={<Text size="sm" mono tabular weight="normal">{formatDisplayDate(createdAt)}</Text>}
      />
      <Item
        variant="ghost"
        rounded="none"
        padding="none"
        size="sm"
        icon={<LogIn />}
        iconVariant="primary" iconSize="xs" iconRounded="control"
        label={t('lastSignIn')}
        suffix={<Text size="sm" mono tabular weight="normal">{formatDisplayDateTime(lastSignInAt)}</Text>}
      />
    </SettingsSection>
  );
}
