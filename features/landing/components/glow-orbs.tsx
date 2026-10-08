'use client';

import * as motion from 'motion/react-client';
import { useEffect, useState } from 'react';


const orbs = [
  {
    className: 'left-16 top-16 h-20 w-20 bg-primary/50 blur-xl opacity-30',
    animate: { x: [0, 180, 80, 0], y: [0, 160, 220, 0], scale: [1, 1.5, 0.8, 1] },
    duration: 36,
  },
  {
    className: 'bottom-16 right-16 h-32 w-32 bg-primary/50 blur-2xl opacity-20',
    animate: { x: [0, -160, -80, 0], y: [0, -180, -100, 0], scale: [1, 0.7, 1.3, 1] },
    duration: 44,
  },
  {
    className: 'top-1/2 left-1/3 h-24 w-24 bg-orange-400/30 blur-2xl opacity-25',
    animate: { x: [0, 140, -100, 0], y: [0, 120, -140, 0], scale: [1, 1.4, 0.9, 1] },
    duration: 30,
  },
  {
    className: 'bottom-1/3 right-1/3 h-16 w-16 bg-primary/40 blur-xl opacity-20',
    animate: { x: [0, -150, 120, 0], y: [0, -130, 100, 0], scale: [1, 0.6, 1.4, 1] },
    duration: 50,
  },
];

export function GlowOrbs() {
  const [isMd, setIsMd] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    setIsMd(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsMd(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  if (!isMd) return null;

  return (
    <>
      {orbs.map((orb, i) => (
        <motion.div
          key={i}
          className={`absolute rounded-full pointer-events-none ${orb.className}`}
          animate={orb.animate}
          transition={{ duration: orb.duration, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </>
  );
}
