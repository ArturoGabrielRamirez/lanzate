'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { CSSProperties, ReactNode, RefObject } from 'react';

const ANIMATION_CONFIG = { SMOOTH_TAU: 0.25, MIN_COPIES: 2, COPY_HEADROOM: 2 };

export interface LogoLoopItem {
  src: string;
  alt?: string;
  title?: string;
}

interface LogoLoopProps {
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

function useResizeObserver(callback: () => void, elements: Array<RefObject<HTMLElement | null>>, dependencies: unknown[]) {
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', callback);
      callback();
      return () => window.removeEventListener('resize', callback);
    }

    const observers = elements.map((ref) => {
      if (!ref.current) return null;
      const observer = new ResizeObserver(callback);
      observer.observe(ref.current);
      return observer;
    });

    callback();

    return () => {
      observers.forEach((observer) => observer?.disconnect());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callback, elements, ...dependencies]);
}

function useImageLoader(seqRef: RefObject<HTMLElement | null>, onLoad: () => void, dependencies: unknown[]) {
  useEffect(() => {
    const images = seqRef.current?.querySelectorAll('img') ?? [];
    if (images.length === 0) {
      onLoad();
      return;
    }

    let remaining = images.length;
    const handleLoad = () => {
      remaining -= 1;
      if (remaining === 0) onLoad();
    };

    images.forEach((img) => {
      if (img.complete) {
        handleLoad();
      } else {
        img.addEventListener('load', handleLoad, { once: true });
        img.addEventListener('error', handleLoad, { once: true });
      }
    });

    return () => {
      images.forEach((img) => {
        img.removeEventListener('load', handleLoad);
        img.removeEventListener('error', handleLoad);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onLoad, seqRef, ...dependencies]);
}

function useAnimationLoop(
  trackRef: RefObject<HTMLDivElement | null>,
  targetVelocity: number,
  seqWidth: number,
  isHovered: boolean,
  hoverSpeed: number | undefined,
) {
  const rafRef = useRef<number | null>(null);
  const lastTimestampRef = useRef<number | null>(null);
  const offsetRef = useRef(0);
  const velocityRef = useRef(0);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    if (seqWidth > 0) {
      offsetRef.current = ((offsetRef.current % seqWidth) + seqWidth) % seqWidth;
      track.style.transform = `translate3d(${-offsetRef.current}px, 0, 0)`;
    }

    const animate = (timestamp: number) => {
      if (lastTimestampRef.current === null) lastTimestampRef.current = timestamp;

      const deltaTime = Math.max(0, timestamp - lastTimestampRef.current) / 1000;
      lastTimestampRef.current = timestamp;

      const target = isHovered && hoverSpeed !== undefined ? hoverSpeed : targetVelocity;
      const easingFactor = 1 - Math.exp(-deltaTime / ANIMATION_CONFIG.SMOOTH_TAU);
      velocityRef.current += (target - velocityRef.current) * easingFactor;

      if (seqWidth > 0) {
        let nextOffset = offsetRef.current + velocityRef.current * deltaTime;
        nextOffset = ((nextOffset % seqWidth) + seqWidth) % seqWidth;
        offsetRef.current = nextOffset;
        track.style.transform = `translate3d(${-offsetRef.current}px, 0, 0)`;
      }

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastTimestampRef.current = null;
    };
  }, [targetVelocity, seqWidth, isHovered, hoverSpeed, trackRef]);
}

/**
 * A horizontal, infinitely-looping logo strip — ported from
 * github.com/DavidHDev/react-bits (Animations/LogoLoop), trimmed to the
 * horizontal-only case we need.
 *
 * Unlike a CSS `@keyframes` marquee (which hardcodes how far to slide and
 * how many copies to render), this measures one sequence's real pixel width
 * and renders exactly as many copies as the container needs to always stay
 * full — `ceil(containerWidth / sequenceWidth) + headroom` — so there's
 * never a stretch of empty track between the last copy and the one
 * wrapping back around. A rAF loop with exponential smoothing drives the
 * offset (modulo the sequence width) instead of a fixed-distance CSS
 * animation, which is also what makes pausing/slowing on hover ease instead
 * of hard-stopping.
 */
export const LogoLoop = memo(function LogoLoop({
  logos,
  speed = 80,
  logoHeight = 32,
  gap = 48,
  pauseOnHover = true,
  fadeOut = true,
  ariaLabel = 'Logos',
  className,
  renderItem,
}: LogoLoopProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const seqRef = useRef<HTMLUListElement>(null);

  const [seqWidth, setSeqWidth] = useState(0);
  const [copyCount, setCopyCount] = useState(ANIMATION_CONFIG.MIN_COPIES);
  const [isHovered, setIsHovered] = useState(false);

  const hoverSpeed = pauseOnHover ? 0 : undefined;
  const targetVelocity = Math.abs(speed);

  const updateDimensions = useCallback(() => {
    const containerWidth = containerRef.current?.clientWidth ?? 0;
    const sequenceWidth = seqRef.current?.getBoundingClientRect().width ?? 0;

    if (sequenceWidth > 0) {
      setSeqWidth(Math.ceil(sequenceWidth));
      const copiesNeeded = Math.ceil(containerWidth / sequenceWidth) + ANIMATION_CONFIG.COPY_HEADROOM;
      setCopyCount(Math.max(ANIMATION_CONFIG.MIN_COPIES, copiesNeeded));
    }
  }, []);

  const resizeTargets = useMemo(() => [containerRef, seqRef], []);
  useResizeObserver(updateDimensions, resizeTargets, [logos, gap, logoHeight]);
  useImageLoader(seqRef, updateDimensions, [logos, gap, logoHeight]);
  useAnimationLoop(trackRef, targetVelocity, seqWidth, isHovered, hoverSpeed);

  function renderLogoItem(item: LogoLoopItem, key: string) {
    const content = renderItem ? (
      renderItem(item, key)
    ) : (
      <img src={item.src} alt={item.alt ?? ''} title={item.title} loading="lazy" decoding="async" draggable={false} />
    );
    return (
      <li className="logoloop__item" key={key} role="listitem">
        {content}
      </li>
    );
  }

  const logoLists = Array.from({ length: copyCount }, (_, copyIndex) => (
    <ul
      className="logoloop__list"
      key={`copy-${copyIndex}`}
      role="list"
      aria-hidden={copyIndex > 0 || undefined}
      ref={copyIndex === 0 ? seqRef : undefined}
    >
      {logos.map((item, itemIndex) => renderLogoItem(item, `${copyIndex}-${itemIndex}`))}
    </ul>
  ));

  return (
    <div
      ref={containerRef}
      className={['logoloop', fadeOut && 'logoloop--fade', className].filter(Boolean).join(' ')}
      style={
        {
          '--logoloop-gap': `${gap}px`,
          '--logoloop-logoHeight': `${logoHeight}px`,
        } as CSSProperties
      }
      role="region"
      aria-label={ariaLabel}
    >
      <div
        className="logoloop__track"
        ref={trackRef}
        onMouseEnter={() => pauseOnHover && setIsHovered(true)}
        onMouseLeave={() => pauseOnHover && setIsHovered(false)}
      >
        {logoLists}
      </div>
    </div>
  );
});
