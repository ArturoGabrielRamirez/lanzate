'use client';

import { Barcode, Check, Globe, MonitorSmartphone, Store } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { SiMercadopago } from 'react-icons/si';

import { Reveal } from '@/features/landing/components/industrial/reveal';
import { SectionShell } from '@/features/landing/components/industrial/section-shell';
import type { IndustrialLandingContent } from '@/features/landing/types/industrial-landing.types';
import { cn } from '@/features/shadcn/utils/cn';

import type { ComponentType, ReactNode } from 'react';

const EASE = [0.16, 1, 0.3, 1] as const;

type BenefitsContent = IndustrialLandingContent['benefits'];

export function BenefitsSection({ benefits }: { benefits: BenefitsContent }) {
  const itemById = Object.fromEntries(benefits.items.map((item) => [item.id, item]));

  return (
    <SectionShell id="beneficios" eyebrow={benefits.eyebrow}>
      <Reveal className="mb-12 max-w-2xl">
        <h2 className="text-balance text-3xl font-semibold text-foreground md:text-4xl">{benefits.title}</h2>
        <p className="mt-3 text-muted-foreground">{benefits.subtitle}</p>
      </Reveal>

      <div className="divide-y divide-border border-y border-border">
        <SpecRow index="01" icon={SiMercadopago} title={itemById.mercadopago.title} description={itemById.mercadopago.description}>
          <PaymentReadout caption={benefits.rows.mercadopago.caption} readout={benefits.rows.mercadopago.readout} />
        </SpecRow>
        <SpecRow index="02" icon={Barcode} title={itemById.barcode.title} description={itemById.barcode.description}>
          <BarcodeReadout caption={benefits.rows.barcode.caption} readout={benefits.rows.barcode.readout} />
        </SpecRow>
        <SpecRow index="03" icon={MonitorSmartphone} title={itemById.allinone.title} description={itemById.allinone.description}>
          <DeviceChecklist
            caption={benefits.rows.allinone.caption}
            labels={[benefits.rows.allinone.mobile, benefits.rows.allinone.tablet, benefits.rows.allinone.desktop]}
          />
        </SpecRow>
        <SpecRow index="04" icon={Globe} title={itemById.domain.title} description={itemById.domain.description}>
          <DomainTypewriter caption={benefits.rows.domain.caption} preview={benefits.rows.domain.preview} />
        </SpecRow>
        <SpecRow index="05" icon={Store} title={itemById.speed.title} description={itemById.speed.description}>
          <SyncGauge
            caption={benefits.rows.speed.caption}
            offlineLabel={benefits.rows.speed.offline}
            onlineLabel={benefits.rows.speed.online}
          />
        </SpecRow>
      </div>
    </SectionShell>
  );
}

function SpecRow({
  index,
  icon: Icon,
  title,
  description,
  children,
}: {
  index: string;
  icon: ComponentType<{ className?: string }>;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Reveal>
      <div className="grid gap-6 py-8 md:grid-cols-[4rem_1fr_1fr] md:items-center">
        <div className="flex items-center gap-3 md:flex-col md:items-start md:gap-2">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-border bg-muted">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          <span className="font-mono text-sm text-muted-foreground">{index}</span>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground">{title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        <div className="flex items-center">{children}</div>
      </div>
    </Reveal>
  );
}

function PaymentReadout({ caption, readout }: { caption: string; readout: string }) {
  const [approved, setApproved] = useState(false);

  return (
    <div className="flex w-full items-center gap-4 border border-border bg-muted p-3">
      <div className="relative flex h-10 w-16 shrink-0 items-center justify-center rounded-sm bg-foreground/90">
        <motion.span
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.3, ease: EASE }}
          onAnimationComplete={() => setApproved(true)}
          className="flex h-5 w-5 items-center justify-center rounded-full bg-primary"
        >
          <Check className="h-3 w-3 text-primary-foreground" strokeWidth={3} />
        </motion.span>
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="font-mono text-[11px] uppercase tracking-wide text-muted-foreground">{caption}</span>
        <motion.span
          initial={{ opacity: 0.4 }}
          animate={{ opacity: approved ? 1 : 0.4 }}
          transition={{ duration: 0.3 }}
          className="font-mono text-sm text-foreground"
        >
          {readout}
        </motion.span>
      </div>
    </div>
  );
}

function BarcodeReadout({ caption, readout }: { caption: string; readout: string }) {
  const [scanned, setScanned] = useState(false);

  return (
    <div className="flex w-full items-center gap-4 border border-border bg-muted p-3">
      <div className="relative h-10 w-16 shrink-0 overflow-hidden rounded-sm bg-foreground/90">
        <span
          className="absolute inset-x-1 top-0 h-[2px] bg-primary animate-scan-line"
          onAnimationIteration={() => setScanned(true)}
        />
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="font-mono text-[11px] uppercase tracking-wide text-muted-foreground">{caption}</span>
        <motion.span
          initial={{ opacity: 0.4 }}
          animate={{ opacity: scanned ? 1 : 0.4 }}
          transition={{ duration: 0.3 }}
          className="font-mono text-sm text-foreground"
        >
          {readout}
        </motion.span>
      </div>
    </div>
  );
}

function DeviceChecklist({ caption, labels }: { caption: string; labels: string[] }) {
  return (
    <motion.div
      className="flex w-full flex-col gap-2 border border-border bg-muted p-3"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-60px' }}
      variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.22, delayChildren: 0.1 } } }}
    >
      <span className="font-mono text-[11px] uppercase tracking-wide text-muted-foreground">{caption}</span>
      {labels.map((label) => (
        <motion.div
          key={label}
          variants={{
            hidden: { opacity: 0.35 },
            visible: { opacity: 1 },
          }}
          className="flex items-center gap-2"
        >
          <motion.span
            variants={{
              hidden: { scale: 0, opacity: 0 },
              visible: { scale: 1, opacity: 1 },
            }}
            transition={{ duration: 0.3, ease: EASE }}
            className="flex h-4 w-4 items-center justify-center rounded-sm bg-primary text-primary-foreground"
          >
            <Check className="h-3 w-3" strokeWidth={3} />
          </motion.span>
          <span className="font-mono text-sm text-foreground">{label}</span>
        </motion.div>
      ))}
    </motion.div>
  );
}

function DomainTypewriter({ caption, preview }: { caption: string; preview: string }) {
  const chars = preview.split('');

  return (
    <div className="flex w-full flex-col gap-1.5 border border-border bg-muted p-3">
      <span className="font-mono text-[11px] uppercase tracking-wide text-muted-foreground">{caption}</span>
      <motion.div
        className="font-mono text-sm text-foreground"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: '-60px' }}
        variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.035 } } }}
      >
        {chars.map((char, i) => (
          <motion.span
            key={i}
            variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
            className={cn(char === '.' && 'text-primary')}
          >
            {char}
          </motion.span>
        ))}
        <motion.span
          aria-hidden="true"
          className="ml-0.5 inline-block h-3.5 w-[2px] bg-primary align-middle"
          animate={{ opacity: [1, 1, 0, 0] }}
          transition={{ duration: 0.9, repeat: Infinity, times: [0, 0.5, 0.5, 1] }}
        />
      </motion.div>
    </div>
  );
}

function SyncGauge({
  caption,
  offlineLabel,
  onlineLabel,
}: {
  caption: string;
  offlineLabel: string;
  onlineLabel: string;
}) {
  const [synced, setSynced] = useState(false);

  return (
    <div className="flex w-full flex-col gap-2 border border-border bg-muted p-3">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-wide text-muted-foreground">{caption}</span>
        <span className="font-mono text-xs text-foreground">{synced ? onlineLabel : offlineLabel}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
        <motion.div
          className="h-full rounded-full bg-primary"
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, margin: '-60px' }}
          style={{ transformOrigin: '0% 50%' }}
          transition={{ duration: 1.3, delay: 0.3, ease: EASE }}
          onAnimationComplete={() => setSynced(true)}
        />
      </div>
    </div>
  );
}
