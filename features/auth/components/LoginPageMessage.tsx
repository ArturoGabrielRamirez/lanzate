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
    }
  }, [message, t]);

  return null;
}
