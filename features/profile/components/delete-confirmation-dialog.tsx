/**
 * DeleteConfirmationDialog Component
 *
 * Two-flow confirmation modal for scheduling account deletion.
 *
 * Email/password flow (hasPassword === true) — single step:
 *   Reason textarea (min 10 chars) + current password field.
 *   On submit: calls requestDeletionAction directly.
 *
 * OAuth-only flow (hasPassword === false) — two steps:
 *   Step 1: Reason textarea only — the OTP always goes to the caller's own
 *            authenticated email (sendOtpAction derives it server-side, it
 *            is never client-supplied). On submit: calls sendOtpAction →
 *            shows step 2.
 *   Step 2: 6-digit OTP input.
 *            On submit: calls verifyOtpAction (returns a signed token),
 *            then requestDeletionAction with that token as confirmValue.
 *
 * Each async call uses useTransition.
 * Errors are shown via sonner toast; modal closes on success.
 */

'use client';

import { AlertTriangle, Info } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { sendOtpAction, verifyOtpAction } from '@/features/auth/actions';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { ActionButton } from '@/features/global/components/button/action-button';
import { CancelButton } from '@/features/global/components/button/cancel-button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { InputField } from '@/features/global/components/form';
import { Text } from '@/features/global/components/typography/text/text';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { requestDeletionAction } from '@/features/profile/actions/request-deletion.action';
import { MIN_DELETION_REASON_LENGTH } from '@/features/profile/constants';
import type { DeleteConfirmationDialogProps, DeleteDialogStep } from '@/features/profile/types/deletion.types';

// ── Component ─────────────────────────────────────────────────────────────────

export function DeleteConfirmationDialog({
  open,
  onOpenChange,
  hasPassword,
  onSuccess,
}: DeleteConfirmationDialogProps) {
  const t = useTranslations('profile.dangerZone.deleteModal');
  const tRoot = useTranslations();

  // Shared fields
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');

  // Email/password flow
  const [password, setPassword] = useState('');

  // OAuth flow — step 1
  const [step, setStep] = useState<DeleteDialogStep>('form');
  const [otpSentEmail, setOtpSentEmail] = useState('');

  // OAuth flow — step 2
  const [otp, setOtp] = useState('');

  // Transitions
  const [isPendingSubmit, startSubmit] = useTransition();
  const [isPendingOtp, startOtp] = useTransition();
  const [isPendingVerify, startVerify] = useTransition();

  const isPending = isPendingSubmit || isPendingOtp || isPendingVerify;

  // ── Validation helpers ──────────────────────────────────────────────────────

  function validateReason(): boolean {
    if (reason.trim().length < MIN_DELETION_REASON_LENGTH) {
      setReasonError(t('reasonMinLength', { min: MIN_DELETION_REASON_LENGTH, count: reason.trim().length }));
      return false;
    }
    setReasonError('');
    return true;
  }

  // ── Reset state when dialog closes ─────────────────────────────────────────

  function handleOpenChange(value: boolean) {
    if (!value) {
      setReason('');
      setReasonError('');
      setPassword('');
      setStep('form');
      setOtpSentEmail('');
      setOtp('');
    }
    onOpenChange(value);
  }

  // ── Email/password flow ─────────────────────────────────────────────────────

  function handlePasswordSubmit() {
    if (!validateReason()) return;

    startSubmit(async () => {
      const result = await requestDeletionAction({ reason: reason.trim(), confirmValue: password });

      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tRoot, result.message));
        return;
      }

      handleOpenChange(false);
      onSuccess();
      toast.success(translateMessageKey(result.message, tRoot, result.message));
    });
  }

  // ── OAuth flow — step 1: send OTP ──────────────────────────────────────────

  function handleSendOtp() {
    if (!validateReason()) return;

    startOtp(async () => {
      const result = await sendOtpAction();

      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tRoot, result.message));
        return;
      }

      setOtpSentEmail(result.payload?.email ?? '');
      setStep('otp');
    });
  }

  // ── OAuth flow — step 2: verify OTP then request deletion ─────────────────

  function handleVerifyOtp() {
    startVerify(async () => {
      const verifyResult = await verifyOtpAction(otp.trim());

      if (verifyResult.hasError || !verifyResult.payload?.token) {
        toast.error(translateMessageKey(verifyResult.message, tRoot, verifyResult.message));
        return;
      }

      const deleteResult = await requestDeletionAction({
        reason: reason.trim(),
        confirmValue: verifyResult.payload.token,
      });

      if (deleteResult.hasError) {
        toast.error(translateMessageKey(deleteResult.message, tRoot, deleteResult.message));
        return;
      }

      handleOpenChange(false);
      onSuccess();
      toast.success(translateMessageKey(deleteResult.message, tRoot, deleteResult.message));
    });
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <div className="space-y-4 pt-2">
            {/* Warning alert */}
            <BaseSurface variant="destructive" padding="sm" rounded="sm" role="alert" className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
              <Text size="xs" tone="destructive">
                {t('warning')}
              </Text>
            </BaseSurface>

            {/* ── Step 1 (both flows) / Email-password form ──────────────────── */}
            {step === 'form' && (
              <>
                {/* Reason */}
                <InputField
                  as="textarea"
                  label={t('reasonLabel')}
                  isRequired
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    if (reasonError) setReasonError('');
                  }}
                  placeholder={t('reasonPlaceholder')}
                  rows={3}
                  disabled={isPending}
                  description={
                    reasonError ? undefined : t('reasonCount', { count: reason.length, min: MIN_DELETION_REASON_LENGTH })
                  }
                  errorMessage={reasonError || undefined}
                />

                {/* Password field (email/password users) */}
                {hasPassword && (
                  <InputField
                    type="password"
                    label={t('passwordLabel')}
                    isRequired
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('passwordPlaceholder')}
                    disabled={isPending}
                  />
                )}

                {/* Grace period info */}
                <BaseSurface variant="info" padding="sm" rounded="sm" role="status" className="flex items-start gap-2">
                  <Info className="mt-0.5 size-4 shrink-0 text-info-text" />
                  <Text size="xs" tone="info">{t('gracePeriodInfo')}</Text>
                </BaseSurface>

                {/* With a password it is one step (delete); without one, step 1 of 2 (send the code) */}
                <DialogFooter>
                  <CancelButton onClick={() => handleOpenChange(false)} disabled={isPending} label={t('cancelButton')} />
                  <ActionButton
                    action={hasPassword ? 'delete' : 'next'}
                    variant="destructive"
                    onClick={hasPassword ? handlePasswordSubmit : handleSendOtp}
                    isLoading={isPending}
                    label={isPending
                      ? (hasPassword ? t('loading') : t('sendingOtp'))
                      : (hasPassword ? t('submitButton') : t('sendOtpButton'))}
                  />
                </DialogFooter>
              </>
            )}

            {/* ── Step 2 (OAuth-only) — OTP entry ──────────────────────────── */}
            {step === 'otp' && (
              <>
                <Text size="xs">
                  {t('otpSent', { email: otpSentEmail })}
                </Text>

                {/* The one-time code keeps its spaced, centered look: it is read digit by digit */}
                <InputField
                  label={t('otpLabel')}
                  isRequired
                  inputMode="numeric"
                  numericFilter="integer"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder={t('otpPlaceholder')}
                  inputClassName="text-center text-xl tracking-[0.5em] font-mono"
                  disabled={isPending}
                  autoFocus
                />

                <DialogFooter>
                  <CancelButton
                    onClick={() => handleOpenChange(false)}
                    disabled={isPending}
                    label={t('cancelButton')}
                    iconOnlyOnMobile
                    data-footer-align="start"
                  />
                  <ActionButton action="back" onClick={() => setStep('form')} disabled={isPending} />
                  <ActionButton
                    action="delete"
                    onClick={handleVerifyOtp}
                    disabled={otp.length !== 6}
                    isLoading={isPending}
                    label={isPending ? t('verifyingOtp') : t('submitButton')}
                  />
                </DialogFooter>
              </>
            )}
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
