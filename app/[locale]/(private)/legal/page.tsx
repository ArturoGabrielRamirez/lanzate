import { BookOpen, FileText, Globe, Shield } from 'lucide-react';
import { notFound } from 'next/navigation';

import { requireAuth } from '@/features/auth/utils';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { GlowOrbs } from '@/features/landing/components/glow-orbs';
import { LegalEditForm } from '@/features/legal/components/legal-edit-form';
import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';
import type { LegalDocType } from '@/features/legal/types/legal-content.types';
import { LANZATE_AGENTS } from '@/features/layout/constants/lanzate-agents';

export default async function LegalPage() {
    const { dbUser } = await requireAuth();
    if (!LANZATE_AGENTS.includes(dbUser.email)) notFound();

    const [termsContent, privacyContent, cookiesContent] = await Promise.all([
        getLegalContentService('TERMS'),
        getLegalContentService('PRIVACY'),
        getLegalContentService('COOKIES'),
    ]);

    const initialContents: Record<LegalDocType, string> = {
        TERMS: termsContent?.content ?? '',
        PRIVACY: privacyContent?.content ?? '',
        COOKIES: cookiesContent?.content ?? '',
    };

    const versionMap: Record<LegalDocType, number> = {
        TERMS: termsContent?.version ?? 0,
        PRIVACY: privacyContent?.version ?? 0,
        COOKIES: cookiesContent?.version ?? 0,
    };

    const guideSteps = [
        {
            icon: FileText,
            label: 'Seleccioná el documento',
            desc: 'Elegí cuál de los tres documentos legales querés editar: Términos, Privacidad o Cookies.',
        },
        {
            icon: BookOpen,
            label: 'Editá el contenido',
            desc: 'El contenido actual aparece en el editor. Modificalo según sea necesario.',
        },
        {
            icon: Shield,
            label: 'Publicá el documento',
            desc: 'Al publicar se incrementa la versión. Los usuarios con versión desactualizada deberán aceptar la nueva.',
        },
        {
            icon: Globe,
            label: 'El cambio es inmediato',
            desc: 'Las páginas públicas se actualizan al instante. Los usuarios activos son notificados en su próximo ingreso.',
        },
    ];

    return (
        <div className="w-full max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-[3fr_2fr] gap-8 items-start">

            {/* Left — Edit Form */}
            <div className="flex flex-col gap-6">
                <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                        <FileText className="h-5 w-5 text-primary" />
                        <Title className="border-none mb-0 pb-0">Editor de documentos legales</Title>
                    </div>
                    <Typography variant="muted" className="text-sm">
                        Publicá y versioná los documentos legales de Lanzate.
                    </Typography>
                    <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                        <span>TyC v{versionMap.TERMS || '—'}</span>
                        <span>Privacidad v{versionMap.PRIVACY || '—'}</span>
                        <span>Cookies v{versionMap.COOKIES || '—'}</span>
                    </div>
                </div>

                <LegalEditForm
                    initialDocType="TERMS"
                    initialContents={initialContents}
                />
            </div>

            {/* Right — Agent guide panel */}
            <BaseSurface
                grainy
                className="hidden md:flex flex-col gap-6 min-h-80 p-8 bg-card/10 backdrop-blur-2xl relative w-full dark:shadow-2xl shadow-xl self-center"
            >
                <GlowOrbs />

                <div className="relative z-10 flex flex-col gap-2">
                    <Title size="sm" className="border-none mb-0 pb-0 text-primary">Guía rápida</Title>
                    <Typography variant="muted" className="text-xs">
                        Seguí estos pasos para publicar un documento legal.
                    </Typography>
                </div>

                <div className="relative z-10 flex flex-col gap-5">
                    {guideSteps.map(({ icon: Icon, label, desc }, i) => (
                        <div key={i} className="flex items-start gap-3">
                            <div className="flex items-center justify-center h-7 w-7 rounded-full bg-primary/10 shrink-0 mt-0.5">
                                <Icon className="h-3.5 w-3.5 text-primary" />
                            </div>
                            <div className="flex flex-col gap-0.5">
                                <Text size="sm" className="font-semibold text-foreground">{label}</Text>
                                <Text size="xs" className="text-muted-foreground">{desc}</Text>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Markdown cheatsheet */}
                <div className="relative z-10 pt-4 border-t border-border/40 flex flex-col gap-2">
                    <Text size="xs" className="font-semibold text-foreground">Markdown en el editor</Text>
                    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                        <span><code className="text-primary font-mono">##</code> Título → aparece en el temario</span>
                        <span><code className="text-primary font-mono">###</code> Subtítulo → sangría en temario</span>
                        <span><code className="text-primary font-mono">**texto**</code> → <strong className="text-foreground">negrita</strong></span>
                        <span><code className="text-primary font-mono">*texto*</code> → <em>cursiva</em></span>
                        <span><code className="text-primary font-mono">- item</code> → lista</span>
                        <span><code className="text-primary font-mono">---</code> → separador horizontal</span>
                        <span><code className="text-primary font-mono">[texto](url)</code> → enlace</span>
                        <span><code className="text-primary font-mono">| Col | Col |</code> → tabla</span>
                        <span className="text-muted-foreground/60 pl-2">+  <code className="font-mono">|---|---|</code> en la 2ª fila</span>
                    </div>
                </div>

                <div className="relative z-10 pt-3 border-t border-border/40">
                    <Text size="xs" className="text-muted-foreground">
                        Solo los agentes de Lanzate tienen acceso a esta página.
                    </Text>
                </div>
            </BaseSurface>

        </div>
    );
}
