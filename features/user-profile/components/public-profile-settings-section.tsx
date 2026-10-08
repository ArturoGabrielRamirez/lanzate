'use client';

/**
 * PublicProfileSettingsSection
 *
 * Client component rendered within the /profile settings page.
 * Provides the "Perfil público" settings section where users can edit:
 * - displayName, username, profileBio, location
 * - Privacy toggles: profileIsPublic, showActivity, showLocation,
 *   showLikedProducts, showComments
 *
 * Username uniqueness is checked in real time with a 400ms debounce.
 * Form submission is blocked while the check is in-flight or returns an error.
 *
 * Actions called on submit:
 * - updatePublicProfileAction  — persists all non-username fields
 * - updateUsernameAction        — called only when the username was changed
 */

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';

import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { InputField } from '@/features/global/components/form/input-field';
import { checkUsernameAvailabilityAction } from '@/features/user-profile/actions/check-username-availability.action';
import { updatePublicProfileAction } from '@/features/user-profile/actions/update-public-profile.action';
import { updateUsernameAction } from '@/features/user-profile/actions/update-username.action';
import { PrivacyToggleRow } from '@/features/user-profile/components/privacy-toggle-row';
import type { PublicProfileSettingsSectionProps } from '@/features/user-profile/types';

export function PublicProfileSettingsSection({
  initialDisplayName,
  initialUsername,
  initialProfileBio,
  initialLocation,
  initialProfileIsPublic,
  initialShowActivity,
  initialShowLocation,
  initialShowLikedProducts,
  initialShowComments,
}: PublicProfileSettingsSectionProps) {
  const t = useTranslations('auth.profile.publicSection');

  // ── Form field state ──────────────────────────────────────────────────────

  const [displayName, setDisplayName] = useState(initialDisplayName ?? '');
  const [username, setUsername] = useState(initialUsername);
  const [profileBio, setProfileBio] = useState(initialProfileBio ?? '');
  const [location, setLocation] = useState(initialLocation ?? '');

  // Privacy toggles
  const [profileIsPublic, setProfileIsPublic] = useState(initialProfileIsPublic);
  const [showActivity, setShowActivity] = useState(initialShowActivity);
  const [showLocation, setShowLocation] = useState(initialShowLocation);
  const [showLikedProducts, setShowLikedProducts] = useState(initialShowLikedProducts);
  const [showComments, setShowComments] = useState(initialShowComments);

  // ── Username availability state ───────────────────────────────────────────

  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [isCheckingUsername, setIsCheckingUsername] = useState(false);

  // Ref to the pending debounce timer so we can cancel it on each keystroke
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Submit transition ─────────────────────────────────────────────────────

  const [isPending, startTransition] = useTransition();

  // ── Debounced username uniqueness check ───────────────────────────────────

  useEffect(() => {
    // No check needed when the username hasn't changed
    if (username === initialUsername) {
      setUsernameError(null);
      setIsCheckingUsername(false);
      return;
    }

    // Don't check while the field is too short (schema minimum is 3)
    if (!username || username.length < 3) {
      setUsernameError(null);
      setIsCheckingUsername(false);
      return;
    }

    // Mark as in-flight and clear any previous error while typing
    setIsCheckingUsername(true);
    setUsernameError(null);

    // Cancel any previous pending check
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    // Schedule the actual server-action call after 400ms of idle input
    debounceRef.current = setTimeout(async () => {
      try {
        const result = await checkUsernameAvailabilityAction(username);

        if (result.hasError) {
          setUsernameError(t('usernameTaken'));
        } else {
          setUsernameError(null);
        }
      } catch {
        // Network or unexpected errors: surface a generic inline message
        setUsernameError(t('usernameCheckError'));
      } finally {
        setIsCheckingUsername(false);
      }
    }, 400);

    // Cleanup: cancel pending timer when username changes again or component unmounts
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [username, initialUsername]);

  // ── Submit handler ────────────────────────────────────────────────────────

  const isSubmitDisabled = isPending || isCheckingUsername || usernameError !== null;

  function handleSubmit() {
    startTransition(async () => {
      // 1. Persist all non-username public profile fields
      const profileResult = await updatePublicProfileAction({
        displayName: displayName.trim() || undefined,
        profileBio: profileBio.trim() || undefined,
        location: location.trim() || undefined,
        profileIsPublic,
        showActivity,
        showLocation,
        showLikedProducts,
        showComments,
      });

      if (profileResult.hasError) {
        toast.error(t('updateError'));
        return;
      }

      // 2. Persist the username only when it has changed
      if (username !== initialUsername) {
        const usernameResult = await updateUsernameAction(username);

        if (usernameResult.hasError) {
          toast.error(t('usernameUpdateError'));
          return;
        }
      }

      toast.success(t('successToast'));
    });
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <BaseCard variant="default" rounded="md" size="lg" divided>
      <BaseCardHeader title={t('cardTitle')} description={t('cardDescription')} />

      <BaseCardContent className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
          {/* ── Identity fields ────────────────────────────────────────────── */}
          <div className="space-y-4">
            {/* displayName */}
            <InputField
              label={t('displayNameLabel')}
              placeholder={t('displayNamePlaceholder')}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={100}
              description={t('displayNameHint')}
            />

            {/* username */}
            <InputField
              label={t('usernameLabel')}
              placeholder="tunombredeusuario"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={30}
              endText={isCheckingUsername ? t('usernameChecking') : undefined}
              description={
                usernameError
                  ? <span className="text-destructive">{usernameError}</span>
                  : t('usernameHint')
              }
            />

            {/* profileBio */}
            <InputField
              as="textarea"
              label={t('bioLabel')}
              placeholder={t('bioPlaceholder')}
              value={profileBio}
              onChange={(e) => setProfileBio(e.target.value)}
              maxLength={500}
              rows={3}
              description={`${profileBio.length} / 500`}
            />

            {/* location */}
            <InputField
              label={t('locationLabel')}
              placeholder="Ciudad, País"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              maxLength={100}
            />
          </div>

          {/* ── Privacy toggles ────────────────────────────────────────────── */}
          <div className="space-y-4 border-t border-border pt-4 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
            {/* <div>
              <h4 className="text-sm font-medium text-foreground">{t('privacyTitle')}</h4>
              <p className="text-xs text-muted-foreground mt-0.5">
                {t('privacyDescription')}
              </p>
            </div> */}

            <PrivacyToggleRow
              id="settings-profileIsPublic"
              label={t('profilePublicLabel')}
              description={t('profilePublicDescription')}
              checked={profileIsPublic}
              onCheckedChange={setProfileIsPublic}
            />
            <PrivacyToggleRow
              id="settings-showActivity"
              label={t('showActivityLabel')}
              description={t('showActivityDescription')}
              checked={showActivity}
              onCheckedChange={setShowActivity}
            />
            <PrivacyToggleRow
              id="settings-showLocation"
              label={t('showLocationLabel')}
              description={t('showLocationDescription')}
              checked={showLocation}
              onCheckedChange={setShowLocation}
            />
            <PrivacyToggleRow
              id="settings-showLikedProducts"
              label={t('showLikedProductsLabel')}
              description={t('showLikedProductsDescription')}
              checked={showLikedProducts}
              onCheckedChange={setShowLikedProducts}
            />
            <PrivacyToggleRow
              id="settings-showComments"
              label={t('showCommentsLabel')}
              description={t('showCommentsDescription')}
              checked={showComments}
              onCheckedChange={setShowComments}
            />
          </div>
        </div>
      </BaseCardContent>

      {/* ── Submit ───────────────────────────────────────────────────────── */}
      <BaseCardFooter align="end">
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={isSubmitDisabled}
          isLoading={isPending}
        >
          {t('saveButton')}
        </Button>
      </BaseCardFooter>
    </BaseCard>
  );
}
