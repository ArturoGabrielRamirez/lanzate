'use client';

import { useEffect, useRef, useState } from 'react';

import { cn } from '@/features/shadcn/utils/cn';

const SCROLL_THRESHOLD_PX = 64;

interface PrivateHeaderNavScrollContainerProps {
  children: React.ReactNode;
}

export function PrivateHeaderNavScrollContainer({
  children,
}: PrivateHeaderNavScrollContainerProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const rafId = useRef<number | null>(null);

  useEffect(() => {
    const computeIsScrolled = () => window.scrollY > SCROLL_THRESHOLD_PX;

    setIsScrolled(computeIsScrolled());

    const onScroll = () => {
      if (rafId.current !== null) return;

      rafId.current = window.requestAnimationFrame(() => {
        rafId.current = null;
        setIsScrolled(computeIsScrolled());
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId.current !== null) {
        window.cancelAnimationFrame(rafId.current);
      }
    };
  }, []);

  return (
    <nav className="w-full">
      <div
        className={cn(
          'container z-10 mx-auto grid h-16 grid-cols-[1fr_auto_auto] items-center border-x border-border px-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] ',
          'transition-colors transition-[backdrop-filter] duration-200',
          isScrolled && 'bg-card/95 backdrop-blur-sm'
        )}
      >
        {children}
      </div>
    </nav>
  );
}
