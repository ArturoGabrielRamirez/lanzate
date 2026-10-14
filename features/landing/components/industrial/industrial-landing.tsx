import { getTranslations } from 'next-intl/server';

import { IndustrialLandingClient } from '@/features/landing/components/industrial/industrial-landing-client';
import type { IndustrialFeatureItem, IndustrialLandingContent } from '@/features/landing/types/industrial-landing.types';

async function IndustrialLanding({ locale }: { locale: string }) {
  const t = await getTranslations({ locale });

  const items: IndustrialFeatureItem[] = [
    { id: 'mercadopago', title: t('sections.features.items.mercadopago.title'), description: t('sections.features.items.mercadopago.description') },
    { id: 'barcode', title: t('sections.features.items.barcode.title'), description: t('sections.features.items.barcode.description') },
    { id: 'allinone', title: t('sections.features.items.allinone.title'), description: t('sections.features.items.allinone.description') },
    { id: 'domain', title: t('sections.features.items.domain.title'), description: t('sections.features.items.domain.description') },
    { id: 'speed', title: t('sections.features.items.speed.title'), description: t('sections.features.items.speed.description') },
  ];

  const content: IndustrialLandingContent = {
    frame: {
      tag: t('landingV2.frame.tag'),
      rev: t('landingV2.frame.rev'),
    },
    nav: {
      hero: t('landingV2.nav.hero'),
      tagline: t('landingV2.nav.tagline'),
      intelligence: t('landingV2.nav.intelligence'),
      system: t('landingV2.nav.system'),
      benefits: t('landingV2.nav.benefits'),
      flow: t('landingV2.nav.flow'),
      team: t('landingV2.nav.team'),
      contact: t('landingV2.nav.contact'),
    },
    hero: {
      eyebrow: t('landingV2.hero.eyebrow'),
      titleBefore: t('hero.titleBefore'),
      titleHighlight: t('hero.titleHighlight'),
      titleAfter: t('hero.titleAfter'),
      subtitle: t('hero.subtitle'),
      ctaPrimary: t('hero.cta.primary'),
      ctaSecondary: t('hero.cta.secondary'),
      readout: {
        freeLabel: t('landingV2.hero.readout.free'),
        modulesLabel: t('landingV2.hero.readout.modules'),
        setupLabel: t('landingV2.hero.readout.setup'),
      },
      mockup: {
        title: t('landingV2.hero.mockup.title'),
        tags: {
          inventory: t('landingV2.hero.mockup.tags.inventory'),
          barcode: t('landingV2.hero.mockup.tags.barcode'),
          sales: t('landingV2.hero.mockup.tags.sales'),
          domain: t('landingV2.hero.mockup.tags.domain'),
          ai: t('landingV2.hero.mockup.tags.ai'),
          whatsapp: t('landingV2.hero.mockup.tags.whatsapp'),
          mercadopago: t('landingV2.hero.mockup.tags.mercadopago'),
        },
      },
    },
    logos: {
      label: t('landingV2.logos.label'),
      items: {
        mercadopago: { alt: t('landingV2.logos.items.mercadopago.alt'), usage: t('landingV2.logos.items.mercadopago.usage') },
        supabase: { alt: t('landingV2.logos.items.supabase.alt'), usage: t('landingV2.logos.items.supabase.usage') },
        resend: { alt: t('landingV2.logos.items.resend.alt'), usage: t('landingV2.logos.items.resend.usage') },
        google: { alt: t('landingV2.logos.items.google.alt'), usage: t('landingV2.logos.items.google.usage') },
        facebook: { alt: t('landingV2.logos.items.facebook.alt'), usage: t('landingV2.logos.items.facebook.usage') },
        gemini: { alt: t('landingV2.logos.items.gemini.alt'), usage: t('landingV2.logos.items.gemini.usage') },
      },
    },
    tagline: {
      eyebrow: t('landingV2.tagline.eyebrow'),
      line1: t('landingV2.tagline.line1'),
      line2: t('landingV2.tagline.line2'),
      figureCaption: t('landingV2.tagline.figureCaption'),
    },
    intelligence: {
      eyebrow: t('landingV2.intelligence.eyebrow'),
      title: t('landingV2.intelligence.title'),
      subtitle: t('landingV2.intelligence.subtitle'),
      navi: {
        label: t('landingV2.intelligence.navi.label'),
        description: t('landingV2.intelligence.navi.description'),
        demos: [
          { user: t('landingV2.intelligence.navi.demos.demo1.user'), reply: t('landingV2.intelligence.navi.demos.demo1.reply') },
          { user: t('landingV2.intelligence.navi.demos.demo2.user'), reply: t('landingV2.intelligence.navi.demos.demo2.reply') },
          { user: t('landingV2.intelligence.navi.demos.demo3.user'), reply: t('landingV2.intelligence.navi.demos.demo3.reply') },
        ],
      },
      whatsapp: {
        label: t('landingV2.intelligence.whatsapp.label'),
        description: t('landingV2.intelligence.whatsapp.description'),
        demos: [
          { user: t('landingV2.intelligence.whatsapp.demos.demo1.user'), reply: t('landingV2.intelligence.whatsapp.demos.demo1.reply') },
          { user: t('landingV2.intelligence.whatsapp.demos.demo2.user'), reply: t('landingV2.intelligence.whatsapp.demos.demo2.reply') },
          { user: t('landingV2.intelligence.whatsapp.demos.demo3.user'), reply: t('landingV2.intelligence.whatsapp.demos.demo3.reply') },
        ],
      },
    },
    system: {
      eyebrow: t('landingV2.system.eyebrow'),
      title: t('landingV2.system.title'),
      subtitle: t('sections.features.subtitle'),
      modules: [
        t('landingV2.system.modules.inventory'),
        t('landingV2.system.modules.orders'),
        t('landingV2.system.modules.payments'),
        t('landingV2.system.modules.analytics'),
        t('landingV2.system.modules.employees'),
        t('landingV2.system.modules.branches'),
        t('landingV2.system.modules.suppliers'),
        t('landingV2.system.modules.campaigns'),
      ],
    },
    benefits: {
      eyebrow: t('landingV2.benefits.eyebrow'),
      title: t('landingV2.benefits.title'),
      subtitle: t('landingV2.benefits.subtitle'),
      items,
      rows: {
        mercadopago: {
          caption: t('landingV2.benefits.rows.mercadopago.caption'),
          readout: t('landingV2.benefits.rows.mercadopago.readout'),
        },
        barcode: {
          caption: t('landingV2.benefits.rows.barcode.caption'),
          readout: t('landingV2.benefits.rows.barcode.readout'),
        },
        allinone: {
          caption: t('landingV2.benefits.rows.allinone.caption'),
          mobile: t('landingV2.benefits.rows.allinone.mobile'),
          tablet: t('landingV2.benefits.rows.allinone.tablet'),
          desktop: t('landingV2.benefits.rows.allinone.desktop'),
        },
        domain: {
          caption: t('landingV2.benefits.rows.domain.caption'),
          preview: t('landingV2.benefits.rows.domain.preview'),
        },
        speed: {
          caption: t('landingV2.benefits.rows.speed.caption'),
          offline: t('landingV2.benefits.rows.speed.offline'),
          online: t('landingV2.benefits.rows.speed.online'),
        },
      },
    },
    flow: {
      eyebrow: t('landingV2.flow.eyebrow'),
      title: t('landingV2.flow.title'),
      subtitle: t('landingV2.flow.subtitle'),
      steps: [
        { title: t('landingV2.flow.steps.step1.title'), description: t('landingV2.flow.steps.step1.description') },
        { title: t('landingV2.flow.steps.step2.title'), description: t('landingV2.flow.steps.step2.description') },
        { title: t('landingV2.flow.steps.step3.title'), description: t('landingV2.flow.steps.step3.description') },
      ],
    },
    team: {
      eyebrow: t('landingV2.team.eyebrow'),
      titleBefore: t('sections.about.titleBefore'),
      titleHighlight: t('sections.about.titleHighlight'),
      titleAfter: t('sections.about.titleAfter'),
      subtitle: t('sections.about.subtitle'),
      overlayTitle: t('sections.about.overlay.title'),
      overlaySubtitle: t('sections.about.overlay.subtitle'),
      body: t('sections.about.overlay.body'),
      readMoreLabel: t('sections.about.overlay.readMore'),
      figureCaption: t('landingV2.team.figureCaption'),
    },
    contact: {
      eyebrow: t('landingV2.contact.eyebrow'),
      titleBefore: t('sections.contact.titleBefore'),
      titleHighlight: t('sections.contact.titleHighlight'),
      titleAfter: t('sections.contact.titleAfter'),
      subtitle: t('sections.contact.subtitle'),
      overlayTitle: t('sections.contact.overlay.title'),
      overlaySubtitle: t('sections.contact.overlay.subtitle'),
      formTitle: t('sections.contact.form.title'),
      formDescription: t('sections.contact.form.description'),
      figureCaption: t('landingV2.contact.figureCaption'),
    },
  };

  return <IndustrialLandingClient content={content} />;
}

export { IndustrialLanding };
