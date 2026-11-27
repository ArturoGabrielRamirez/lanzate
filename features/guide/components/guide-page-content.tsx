'use client';

import { useState } from 'react';

import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { GuideSection } from '@/features/guide/components/guide-section';
import { GUIDE_SECTIONS } from '@/features/guide/constants/guide-content';

export function GuidePageContent() {
  const [openId, setOpenId] = useState<string | null>(null);

  function handleToggle(id: string) {
    setOpenId((prev) => (prev === id ? null : id));
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div>
        <Title as="h1" size="xs">Centro de ayuda</Title>
        <Text size="xs" className="mt-1">
          Respuestas frecuentes sobre tu tienda. Las secciones marcadas con{' '}
          <span className="font-mono text-[10px] text-primary/70">✦ NAVI</span>{' '}
          pueden responderse directamente desde el asistente.
        </Text>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {GUIDE_SECTIONS.map((section) => (
          <GuideSection
            key={section.id}
            section={section}
            open={openId === section.id}
            onToggle={() => handleToggle(section.id)}
          />
        ))}
      </div>
    </div>
  );
}
