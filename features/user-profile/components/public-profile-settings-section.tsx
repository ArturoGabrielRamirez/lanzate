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

import { useEffect, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { checkUsernameAvailabilityAction } from '@/features/user-profile/actions/check-username-availability.action';
import { updatePublicProfileAction } from '@/features/user-profile/actions/update-public-profile.action';
import { updateUsernameAction } from '@/features/user-profile/actions/update-username.action';
import type { PublicProfileSettingsSectionProps } from '@/features/user-profile/types';
import { Button } from '@/features/global/components/button/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/features/shadcn/components/ui/card';
import { Input } from '@/features/shadcn/components/ui/input';
import { Label } from '@/features/shadcn/components/ui/label';
import { Switch } from '@/features/shadcn/components/ui/switch';
import { Textarea } from '@/features/shadcn/components/ui/textarea';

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
          setUsernameError('Este nombre de usuario ya está en uso.');
        } else {
          setUsernameError(null);
        }
      } catch {
        // Network or unexpected errors: surface a generic inline message
        setUsernameError('Error al verificar disponibilidad. Inténtalo de nuevo.');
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
        toast.error('No se pudo actualizar el perfil. Inténtalo de nuevo.');
        return;
      }

      // 2. Persist the username only when it has changed
      if (username !== initialUsername) {
        const usernameResult = await updateUsernameAction(username);

        if (usernameResult.hasError) {
          toast.error('No se pudo actualizar el nombre de usuario. Inténtalo de nuevo.');
          return;
        }
      }

      toast.success('Perfil público actualizado correctamente.');
    });
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <Card className="rounded-lg border border-border bg-card shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg">Perfil público</CardTitle>
        <CardDescription>
          Administra cómo apareces ante otros usuarios en Lanzate.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* ── Identity fields ──────────────────────────────────────────────── */}
        <div className="space-y-4">
          {/* displayName */}
          <div className="space-y-1.5">
            <Label htmlFor="public-display-name">Nombre a mostrar</Label>
            <Input
              id="public-display-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Tu nombre público"
              maxLength={100}
            />
            <p className="text-xs text-muted-foreground">
              Si no lo completas, se mostrará tu nombre de usuario.
            </p>
          </div>

          {/* username */}
          <div className="space-y-1.5">
            <Label htmlFor="public-username">Nombre de usuario</Label>
            <div className="relative">
              <Input
                id="public-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="tunombredeusuario"
                maxLength={30}
                aria-invalid={usernameError !== null}
                aria-describedby={
                  usernameError ? 'username-error' : 'username-hint'
                }
              />
              {isCheckingUsername && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  Verificando…
                </span>
              )}
            </div>
            {usernameError ? (
              <p id="username-error" className="text-xs text-destructive">
                {usernameError}
              </p>
            ) : (
              <p id="username-hint" className="text-xs text-muted-foreground">
                Solo letras, números y guiones bajos. Entre 3 y 30 caracteres.
              </p>
            )}
          </div>

          {/* profileBio */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="public-profile-bio">Biografía</Label>
              <span className="text-xs text-muted-foreground" aria-live="polite">
                {profileBio.length} / 500
              </span>
            </div>
            <Textarea
              id="public-profile-bio"
              value={profileBio}
              onChange={(e) => setProfileBio(e.target.value)}
              placeholder="Cuéntanos algo sobre ti…"
              maxLength={500}
              rows={3}
            />
          </div>

          {/* location */}
          <div className="space-y-1.5">
            <Label htmlFor="public-location">Ubicación</Label>
            <Input
              id="public-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ciudad, País"
              maxLength={100}
            />
          </div>
        </div>

        {/* ── Privacy toggles ──────────────────────────────────────────────── */}
        <div className="border-t border-border pt-4 space-y-4">
          <div>
            <h4 className="text-sm font-medium text-foreground">Privacidad</h4>
            <p className="text-xs text-muted-foreground mt-0.5">
              Controla qué partes de tu perfil son visibles para otros usuarios.
            </p>
          </div>

          {/* profileIsPublic */}
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <Label htmlFor="switch-profile-is-public" className="cursor-pointer">
                Perfil público
              </Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Los visitantes pueden ver tu perfil completo sin necesidad de seguirte.
              </p>
            </div>
            <Switch
              id="switch-profile-is-public"
              checked={profileIsPublic}
              onCheckedChange={setProfileIsPublic}
            />
          </div>

          {/* showActivity */}
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <Label htmlFor="switch-show-activity" className="cursor-pointer">
                Mostrar actividad
              </Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Otros usuarios pueden ver tu historial de actividad pública.
              </p>
            </div>
            <Switch
              id="switch-show-activity"
              checked={showActivity}
              onCheckedChange={setShowActivity}
            />
          </div>

          {/* showLocation */}
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <Label htmlFor="switch-show-location" className="cursor-pointer">
                Mostrar ubicación
              </Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Tu ubicación aparece visible en tu perfil público.
              </p>
            </div>
            <Switch
              id="switch-show-location"
              checked={showLocation}
              onCheckedChange={setShowLocation}
            />
          </div>

          {/* showLikedProducts */}
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <Label htmlFor="switch-show-liked-products" className="cursor-pointer">
                Mostrar productos favoritos
              </Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Otros pueden ver la pestaña de productos que te gustaron.
              </p>
            </div>
            <Switch
              id="switch-show-liked-products"
              checked={showLikedProducts}
              onCheckedChange={setShowLikedProducts}
            />
          </div>

          {/* showComments */}
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <Label htmlFor="switch-show-comments" className="cursor-pointer">
                Mostrar comentarios
              </Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                Otros pueden ver tus comentarios en productos cuando esté disponible.
              </p>
            </div>
            <Switch
              id="switch-show-comments"
              checked={showComments}
              onCheckedChange={setShowComments}
            />
          </div>
        </div>

        {/* ── Submit ───────────────────────────────────────────────────────── */}
        <div className="flex justify-end border-t border-border pt-4">
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitDisabled}
            isLoading={isPending}
          >
            Guardar cambios
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
