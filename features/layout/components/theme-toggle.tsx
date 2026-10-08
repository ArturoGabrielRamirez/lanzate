'use client';

import { AnimatePresence } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import * as motion from 'motion/react-client';
import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

import { Button } from "@/features/global/components/button/button";
import { THEME_DARK, THEME_LIGHT, THEME_TOGGLE_ANIMATION_DURATION } from '@/features/layout/constants/layout.constants';

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const t = useTranslations('layout.themeToggle');

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <Button variant="outline" size="icon" aria-label={t('toggleTheme')}>
        <Sun />
      </Button>
    );
  }

  const isDark = theme === THEME_DARK;

  const toggleTheme = () => {
    setTheme(isDark ? THEME_LIGHT : THEME_DARK);
  };

  const nextModeLabel = isDark ? t('light') : t('dark');
  const switchLabel = t('switchToMode', { mode: nextModeLabel });

  return (
    <Button
      variant="default"
      size="icon"
      onClick={toggleTheme}
      aria-label={switchLabel}
      tooltip={switchLabel}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {isDark ? (
          <motion.div
            key="sun"
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0, rotate: 180 }}
            transition={{ duration: THEME_TOGGLE_ANIMATION_DURATION }}
          >
            <Sun />
          </motion.div>
        ) : (
          <motion.div
            key="moon"
            initial={{ scale: 0, rotate: 180 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0, rotate: -180 }}
            transition={{ duration: THEME_TOGGLE_ANIMATION_DURATION }}
          >
            <Moon />
          </motion.div>
        )}
      </AnimatePresence>
    </Button>
  );
}

export { ThemeToggle };
