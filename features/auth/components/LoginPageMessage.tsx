'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { toast } from 'sonner';

import type { LoginPageMessageProps } from '@/features/auth/types';

/**
 * Renders the right toast for whatever `message`/`error`/`info` the OAuth
 * callback (app/auth/callback/route.ts) or the login action put in the
 * query string. The callback has several distinct failure branches
 * (cancelled, missing_code, exchange_failed, user_fetch_failed,
 * user_creation_failed, unexpected_error) — this used to only recognize
 * the two user_creation_failed sub-messages and silently show nothing for
 * every other one, including a plain cancelled "Sign in with Google"
 * (docs/account-store-branch-lifecycle.md §7, hallazgo 16). The final
 * `else` here is the safety net: any `error`/`message` this component
 * doesn't specifically recognize still gets a generic toast instead of
 * disappearing.
 */
export function LoginPageMessage({ message, error, info }: LoginPageMessageProps) {
  const t = useTranslations('auth.login.form.messages');

  useEffect(() => {
    if (info === 'oauth_cancelled') {
      toast.info(t('oauthCancelled'));
    } else if (message === 'account_deleted') {
      toast.info(t('accountDeleted'));
    } else if (message === 'email_already_exists') {
      toast.error(t('emailAlreadyExists'));
    } else if (message === 'account_creation_failed') {
      toast.error(t('accountCreationFailed'));
    } else if (error || message) {
      toast.error(t('oauthError'));
    }
  }, [message, error, info, t]);

  return null;
}
