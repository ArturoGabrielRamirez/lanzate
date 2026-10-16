import { GUIDE_SECTIONS } from '@/features/guide/constants/guide-content';
import { GuideSection } from '@/features/guide/components/guide-section';

export function GuidePageContent() {
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div>
        <h1 className="text-lg font-semibold">Centro de ayuda</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Respuestas frecuentes sobre tu tienda. Las secciones marcadas con{' '}
          <span className="font-mono text-[10px] text-primary/70">✦ NAVI</span>{' '}
          pueden responderse directamente desde el asistente.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {GUIDE_SECTIONS.map((section) => (
          <GuideSection key={section.id} section={section} />
        ))}
      </div>
    </div>
  );
}
