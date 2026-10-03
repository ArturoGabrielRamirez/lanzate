'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { toast } from 'sonner';

import type { LoginPageMessageProps } from '@/features/auth/types';

export function LoginPageMessage({ message }: LoginPageMessageProps) {
  const t = useTranslations('auth.login.form.messages');

  useEffect(() => {
    if (message === 'account_deleted') {
      toast.info(t('accountDeleted'));
    } else if (message === 'email_already_exists') {
      toast.error(t('emailAlreadyExists'));
    } else if (message === 'account_creation_failed') {
      toast.error(t('accountCreationFailed'));
    }
  }, [message, t]);

  return null;
}
