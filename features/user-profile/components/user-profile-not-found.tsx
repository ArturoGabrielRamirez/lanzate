/**
 * UserProfileNotFound Component
 *
 * Adapted from backup/features/profile/components/not-found.tsx.
 * All dark-mode class names, glassmorphism styles, and integer-ID patterns
 * have been removed and replaced with shadcn/ui Card primitives and standard
 * Tailwind design tokens.
 *
 * Rendered by the not-found.tsx route file when Next.js calls notFound()
 * for a username that does not exist.
 */

import { Home, UserX } from 'lucide-react';
import Link from 'next/link';

import { BaseCard, BaseCardContent } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';

// ---------------------------------------------------------------------------
// UserProfileNotFound
// ---------------------------------------------------------------------------

export function UserProfileNotFound() {
  return (
    <div className="self-stretch w-full flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <BaseCard variant="default" rounded="md" grainy>
          <BaseCardContent className="flex flex-col items-center gap-6 py-10 px-6 text-center">
            {/* Icon */}
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted">
              <UserX className="h-10 w-10 text-muted-foreground" aria-hidden strokeWidth={1.5} />
            </div>

            {/* Heading */}
            <div className="flex flex-col gap-2">
              <p className="text-4xl font-bold tracking-tight">404</p>
              <Title as="h1" size="sm">Usuario no encontrado</Title>
              <Text size="xs" leading="relaxed">
                El perfil que buscás no existe o no está disponible públicamente.
                Verificá que el nombre de usuario esté escrito correctamente.
              </Text>
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-3 w-full">
              <Button asChild className="w-full min-h-[44px]">
                <Link href="/" className="flex items-center justify-center gap-2">
                  <Home className="h-4 w-4" />
                  Volver al inicio
                </Link>
              </Button>
            </div>

            {/* Support note */}
            <Text size="caption">
              ¿Necesitás ayuda?{' '}
              <Link
                href="/support"
                className="underline underline-offset-2 hover:text-foreground transition-colors"
              >
                Contacta con soporte técnico
              </Link>
            </Text>
          </BaseCardContent>
        </BaseCard>
      </div>
    </div>
  );
}
