import type { StaticImageData } from 'next/image';
import type { ReactNode } from 'react';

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

// --- Component prop types (industrial landing components) ---

export type SystemSectionProps = {
  system: IndustrialLandingContent['system'];
};

export type BenefitsSectionProps = {
  benefits: IndustrialLandingContent['benefits'];
};

export type FlowSectionProps = {
  flow: IndustrialLandingContent['flow'];
};

export type LogoCarouselSectionProps = {
  logos: IndustrialLandingContent['logos'];
};

export type LogoId = keyof IndustrialLandingContent['logos']['items'];

export type HeroMockupProps = {
  title: string;
  tags: IndustrialLandingContent['hero']['mockup']['tags'];
};

export interface CounterProps {
  value: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
}

export interface ChatExchange {
  user: string;
  reply: string;
}

export interface ChatPreviewProps {
  exchanges: ChatExchange[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

export interface LogoLoopItem {
  src: string;
  alt?: string;
  title?: string;
}

export interface LogoLoopProps {
  logos: LogoLoopItem[];
  speed?: number;
  logoHeight?: number;
  gap?: number;
  pauseOnHover?: boolean;
  fadeOut?: boolean;
  ariaLabel?: string;
  className?: string;
  /** Overrides the default `<img>` rendering for each item — e.g. to wrap it in a tooltip. */
  renderItem?: (item: LogoLoopItem, key: string) => ReactNode;
}

// --- Shared "industrial" sheet primitives (blueprint frame, reveal, exhibit, section shell) ---

export interface BlueprintFrameProps {
  children: ReactNode;
  /** Left of the top bar. Without `tag` and `rev` the sheet draws no bar (the POS draws its own). */
  tag?: ReactNode;
  rev?: ReactNode;
  /** Stretches the sheet to the full height of its container instead of sizing to content — for short pages that should still reach the footer with no gap. */
  fillHeight?: boolean;
  /** Uses the app's wide `container` breakpoints (same width as PrivateHeader) instead of the public sheet's fixed max-w-[1280px] — for private/admin pages that need their sheet to align with the wider private header above it. */
  wide?: boolean;
  /** Keeps the tag/rev bar at a constant px-4 instead of the sheet's responsive px-4 md:px-10 lg:px-16 gutter — for pages (like the dashboard) whose own content stays at a fixed px-4 and shouldn't widen at larger breakpoints. */
  fixedPadding?: boolean;
  /** Shows the tag/rev bar on mobile too (it is desktop-only by default) — for pages whose rev slot holds a control, like the dashboard's mode toggle, that must stay reachable on small screens. */
  showBarOnMobile?: boolean;
  /** Extra classes for the tag/rev bar (e.g. `gap-0` so a collapsed rail keeps the rev slot centered). */
  barClassName?: string;
  className?: string;
}

export interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

export interface ExhibitProps {
  src: StaticImageData;
  alt: string;
  caption?: string;
  className?: string;
  imgClassName?: string;
}

export interface SectionShellProps {
  id: string;
  eyebrow: string;
  children: ReactNode;
  className?: string;
  last?: boolean;
  /** Stretches the section (and wraps children in a flex-1 column) to fill a fillHeight BlueprintFrame instead of sizing to content. */
  fillHeight?: boolean;
}

export type TaglineSectionProps = IndustrialLandingContent['tagline'];

export interface StatusPageShellProps {
  tag: string;
  eyebrow: string;
  children: ReactNode;
  className?: string;
}
