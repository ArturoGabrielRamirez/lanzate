import { FileText, Scale } from 'lucide-react';

import { requireAuth } from '@/features/auth/utils';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { AcceptTermsButton } from '@/features/legal/components/accept-terms-button';
import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';

/**
 * Accept Terms Page
 *
 * Interstitial page shown to authenticated users whose `termsAcceptedVersion`
 * is older than the currently published Terms & Conditions version.
 *
 * Displays the full current terms text and a single "Acepto los términos y
 * condiciones" button wired to `acceptTermsAction`. After acceptance, the
 * action redirects to /dashboard.
 *
 * This page is inside the (private) route group so the user must be authenticated,
 * but the private layout's terms gate skips the redirect check for this path
 * to prevent a redirect loop.
 */
export default async function AcceptTermsPage() {
    await requireAuth();

    const termsContent = await getLegalContentService('TERMS');

    return (
        <div className="container mx-auto px-4 pt-8 pb-16 max-w-3xl">
            <BaseSurface
                grainy
                className="flex flex-col gap-6 p-8 bg-card/10 backdrop-blur-2xl relative dark:shadow-2xl shadow-xl"
            >
                {/* Header */}
                <div className="flex items-start gap-4">
                    <div className="flex items-center justify-center h-12 w-12 rounded-full bg-primary/10 shrink-0 mt-0.5">
                        <Scale className="h-6 w-6 text-primary" />
                    </div>
                    <div className="flex flex-col gap-1">
                        <Title className="border-none mb-0 pb-0">
                            Términos y condiciones actualizados
                        </Title>
                        <Typography variant="muted" className="text-sm">
                            Hemos actualizado nuestros términos y condiciones. Para continuar
                            usando Lanzate, necesitás leerlos y aceptarlos.
                        </Typography>
                        {termsContent?.version && (
                            <Text size="xs" className="text-muted-foreground mt-1">
                                Versión {termsContent.version}
                            </Text>
                        )}
                    </div>
                </div>

                {/* Terms content */}
                <div className="border border-border/60 rounded-lg bg-background/60 p-6 max-h-[60vh] overflow-y-auto">
                    <div className="flex items-center gap-2 text-primary mb-4">
                        <FileText className="h-5 w-5" />
                        <h2 className="text-lg font-bold">TÉRMINOS Y CONDICIONES</h2>
                    </div>

                    {termsContent?.content ? (
                        <div className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                            {termsContent.content}
                        </div>
                    ) : (
                        <div className="text-sm leading-relaxed text-foreground space-y-4">
                            <p>
                                Al usar los Servicios de Lanzate, reconocés que leíste, entendiste y
                                aceptás estar obligado por todos estos Términos Legales.
                            </p>
                            <p>
                                Los Servicios están destinados a usuarios que tengan al menos 18 años
                                de edad. Las personas menores de 18 años no tienen permitido usar o
                                registrarse en los Servicios.
                            </p>
                            <p>
                                Para ver el texto completo de nuestros términos, visitá la{' '}
                                <a
                                    href="/terms-and-conditions"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-primary underline underline-offset-4 hover:text-primary/80"
                                >
                                    página de Términos y Condiciones
                                </a>
                                .
                            </p>
                        </div>
                    )}
                </div>

                {/* Action area */}
                <div className="flex flex-col gap-3">
                    <Typography variant="muted" className="text-xs">
                        Al hacer clic en &quot;Acepto los términos y condiciones&quot; confirmás que leíste
                        y aceptás nuestros Términos y Condiciones y Política de Privacidad.
                    </Typography>
                    <AcceptTermsButton />
                </div>
            </BaseSurface>
        </div>
    );
}
