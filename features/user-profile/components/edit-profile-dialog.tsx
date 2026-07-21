'use client';

/**
 * EditProfileDialog Client Component
 *
 * A shadcn/ui Dialog that lets the profile owner edit their public profile
 * fields and privacy toggles. Triggered by the "Editar perfil" button inside
 * UserProfileHeader.
 *
 * Fields:
 *   - displayName   (text input, optional, max 100 chars)
 *   - profileBio    (textarea, optional, max 500 chars with character counter)
 *   - location      (text input, optional)
 *
 * Privacy toggles (shadcn/ui Switch):
 *   - profileIsPublic
 *   - showActivity
 *   - showLocation
 *   - showLikedProducts
 *   - showComments
 *
 * Submit calls updatePublicProfileAction via useTransition + toast feedback.
 * Prop type defined in features/user-profile/types/ — never inline.
 */

import { Pencil } from 'lucide-react';
import { useTransition, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { updatePublicProfileAction } from '@/features/user-profile/actions/update-public-profile.action';
import type { EditProfileDialogProps, EditProfileInput } from '@/features/user-profile/types';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/features/shadcn/components/ui/dialog';
import { Input } from '@/features/shadcn/components/ui/input';
import { Label } from '@/features/shadcn/components/ui/label';
import { Switch } from '@/features/shadcn/components/ui/switch';
import { Textarea } from '@/features/shadcn/components/ui/textarea';

// ---------------------------------------------------------------------------
// BIO_MAX_CHARS constant
// ---------------------------------------------------------------------------

const BIO_MAX_CHARS = 500;

// ---------------------------------------------------------------------------
// PrivacyToggleRow
//
// Renders a single Switch + label row for a privacy toggle field.
// ---------------------------------------------------------------------------

interface PrivacyToggleRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

function PrivacyToggleRow({ id, label, description, checked, onCheckedChange }: PrivacyToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <Label htmlFor={id} className="text-sm font-medium">
          {label}
        </Label>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// EditProfileDialog
// ---------------------------------------------------------------------------

export function EditProfileDialog({ user }: EditProfileDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Controlled form state — initialized from current user values
  const [displayName, setDisplayName] = useState(user.displayName ?? '');
  const [profileBio, setProfileBio] = useState(user.profileBio ?? '');
  const [location, setLocation] = useState(user.location ?? '');
  const [profileIsPublic, setProfileIsPublic] = useState(user.profileIsPublic);
  const [showActivity, setShowActivity] = useState(user.showActivity);
  const [showLocation, setShowLocation] = useState(user.showLocation);
  const [showLikedProducts, setShowLikedProducts] = useState(user.showLikedProducts);
  const [showComments, setShowComments] = useState(user.showComments);

  const bioCharsRemaining = BIO_MAX_CHARS - profileBio.length;
  const bioOverLimit = bioCharsRemaining < 0;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (bioOverLimit) return;

    const formData: Partial<EditProfileInput> = {
      displayName: displayName.trim() || undefined,
      profileBio: profileBio.trim() || undefined,
      location: location.trim() || undefined,
      profileIsPublic,
      showActivity,
      showLocation,
      showLikedProducts,
      showComments,
    };

    startTransition(async () => {
      const result = await updatePublicProfileAction(formData);
      if (result.hasError) {
        toast.error(result.message ?? 'Error al actualizar el perfil.');
      } else {
        toast.success('Perfil actualizado correctamente.');
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" startIcon={<Pencil className="h-3.5 w-3.5" />}>
          Editar perfil
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar perfil público</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* displayName */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-displayName">Nombre visible</Label>
            <Input
              id="edit-displayName"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Cómo quieres que te vean"
              maxLength={100}
              disabled={isPending}
            />
          </div>

          {/* profileBio */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-profileBio">Biografía</Label>
            <Textarea
              id="edit-profileBio"
              value={profileBio}
              onChange={(e) => setProfileBio(e.target.value)}
              placeholder="Cuéntanos algo sobre ti…"
              rows={4}
              disabled={isPending}
              className={bioOverLimit ? 'border-destructive' : undefined}
            />
            <p
              className={`text-xs text-right ${bioOverLimit ? 'text-destructive' : 'text-muted-foreground'}`}
            >
              {profileBio.length} / {BIO_MAX_CHARS}
            </p>
          </div>

          {/* location */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-location">Ubicación</Label>
            <Input
              id="edit-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Tu ciudad o región"
              maxLength={100}
              disabled={isPending}
            />
          </div>

          {/* Privacy toggles */}
          <div className="flex flex-col gap-3 border-t border-border pt-4">
            <p className="text-sm font-semibold">Privacidad</p>

            <PrivacyToggleRow
              id="edit-profileIsPublic"
              label="Perfil público"
              description="Cualquier persona puede ver tu perfil. Desactívalo para requerir aprobación."
              checked={profileIsPublic}
              onCheckedChange={setProfileIsPublic}
            />
            <PrivacyToggleRow
              id="edit-showActivity"
              label="Mostrar actividad"
              description="Otros usuarios pueden ver tu historial de actividad."
              checked={showActivity}
              onCheckedChange={setShowActivity}
            />
            <PrivacyToggleRow
              id="edit-showLocation"
              label="Mostrar ubicación"
              description="Tu ubicación aparece en tu perfil público."
              checked={showLocation}
              onCheckedChange={setShowLocation}
            />
            <PrivacyToggleRow
              id="edit-showLikedProducts"
              label="Mostrar me gusta"
              description="Otros usuarios pueden ver los productos que te gustan."
              checked={showLikedProducts}
              onCheckedChange={setShowLikedProducts}
            />
            <PrivacyToggleRow
              id="edit-showComments"
              label="Mostrar comentarios"
              description="Tus comentarios en productos serán visibles en tu perfil."
              checked={showComments}
              onCheckedChange={setShowComments}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending || bioOverLimit} isLoading={isPending}>
              Guardar cambios
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
