export interface IndustrialFeatureItem {
  id: 'mercadopago' | 'barcode' | 'allinone' | 'domain' | 'speed';
  title: string;
  description: string;
}

export interface IndustrialLandingContent {
  frame: {
    tag: string;
    rev: string;
  };
  nav: {
    hero: string;
    tagline: string;
    intelligence: string;
    system: string;
    benefits: string;
    flow: string;
    team: string;
    contact: string;
  };
  hero: {
    eyebrow: string;
    titleBefore: string;
    titleHighlight: string;
    titleAfter: string;
    subtitle: string;
    ctaPrimary: string;
    ctaSecondary: string;
    readout: {
      freeLabel: string;
      modulesLabel: string;
      setupLabel: string;
    };
    mockup: {
      title: string;
      tags: {
        inventory: string;
        barcode: string;
        sales: string;
        domain: string;
        ai: string;
        whatsapp: string;
        mercadopago: string;
      };
    };
  };
  logos: {
    label: string;
    items: Record<
      'mercadopago' | 'supabase' | 'resend' | 'google' | 'facebook' | 'gemini',
      { alt: string; usage: string }
    >;
  };
  tagline: {
    eyebrow: string;
    line1: string;
    line2: string;
    figureCaption: string;
  };
  intelligence: {
    eyebrow: string;
    title: string;
    subtitle: string;
    navi: {
      label: string;
      description: string;
      demos: Array<{ user: string; reply: string }>;
    };
    whatsapp: {
      label: string;
      description: string;
      demos: Array<{ user: string; reply: string }>;
    };
  };
  system: {
    eyebrow: string;
    title: string;
    subtitle: string;
    modules: string[];
  };
  benefits: {
    eyebrow: string;
    title: string;
    subtitle: string;
    items: IndustrialFeatureItem[];
    rows: {
      mercadopago: { caption: string; readout: string };
      barcode: { caption: string; readout: string };
      allinone: { caption: string; mobile: string; tablet: string; desktop: string };
      domain: { caption: string; preview: string };
      speed: { caption: string; offline: string; online: string };
    };
  };
  flow: {
    eyebrow: string;
    title: string;
    subtitle: string;
    steps: Array<{ title: string; description: string }>;
  };
  team: {
    eyebrow: string;
    titleBefore: string;
    titleHighlight: string;
    titleAfter: string;
    subtitle: string;
    overlayTitle: string;
    overlaySubtitle: string;
    body: string;
    readMoreLabel: string;
    figureCaption: string;
  };
  contact: {
    eyebrow: string;
    titleBefore: string;
    titleHighlight: string;
    titleAfter: string;
    subtitle: string;
    overlayTitle: string;
    overlaySubtitle: string;
    formTitle: string;
    formDescription: string;
    figureCaption: string;
  };
}
