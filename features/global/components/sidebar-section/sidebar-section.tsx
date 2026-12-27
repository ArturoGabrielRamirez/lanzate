"use client"

import { motion } from 'framer-motion'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { Item } from '@/features/global/components/item/item'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/features/global/components/tooltip/tooltip'
import { Text } from '@/features/global/components/typography/text/text'
import type { NavBtn } from '@/features/global/types/sidebar-nav.types'
import { Link, useRouter } from '@/i18n/navigation'

const containerVariants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.05,
    },
  },
}

const itemVariants = {
  hidden: { opacity: 0, scale: 0.85, y: 4 },
  show: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' as const } },
  exit: { opacity: 0, scale: 0.85, y: 4, transition: { duration: 0.15, ease: 'easeIn' as const } },
}

interface SidebarSectionProps {
  title: string
  icon?: React.ReactNode
  buttons: NavBtn[]
  cols?: 2 | 3 | 4
  variant?: 'nav' | 'actions'
}

const colsClass: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
}

export function SidebarSection({ title, icon, buttons, cols = 4, variant = 'nav' }: SidebarSectionProps) {
  const router = useRouter()
  const tNav = useTranslations('nav')

  return (
    <div className="flex flex-col gap-2 border-b border-dashed border-border/50 pb-4">
      <div className="flex items-center gap-1.5">
        {icon && <span className="text-muted-foreground flex items-center">{icon}</span>}
        <Text size="xs" >{title}</Text>
      </div>
      <motion.div
        className={variant === 'actions' ? 'flex flex-col gap-1.5' : `grid ${colsClass[cols]} gap-2`}
        variants={containerVariants}
        initial="hidden"
        animate="show"
      >
        {buttons.map((btn, i) => (
          <motion.div key={i} variants={itemVariants} className="relative">
            {btn.badge && btn.badge > 0 ? (
              <span className="absolute -top-1 -right-1 z-10 min-w-4 h-4 rounded-full bg-destructive text-destructive-foreground text-[9px] font-bold leading-none flex items-center justify-center px-1 pointer-events-none">
                {btn.badge > 99 ? '99+' : btn.badge}
              </span>
            ) : null}
            {variant === 'actions' ? (
              <Button
                variant="default"
                startIcon={btn.icon}
                className="w-full"
                onClick={btn.onClick ?? (btn.href ? () => router.push(btn.href!) : undefined)}
                disabled={btn.disabled}
                tooltip={btn.disabled ? tNav('comingSoon') : undefined}
                shortcutKey={btn.shortcut?.[0]}
              >
                {btn.label}
              </Button>
            ) : btn.disabled ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="cursor-not-allowed">
                    <Item
                      hover="primary"
                      layout="vertical"
                      icon={btn.icon}
                      label={btn.label}
                      rounded="none"
                      iconRounded="none"
                      size="sm"
                      iconVariant="ghost"
                      iconSize='md'
                      variant="outline"
                      className="aspect-square w-full gap-1 p-1 h-auto opacity-30 pointer-events-none font-mono"
                    />
                  </div>
                </TooltipTrigger>
                <TooltipContent>{tNav('comingSoon')}</TooltipContent>
              </Tooltip>
            ) : (
              <Link href={btn.href || ""}>
                <Item
                  hover="primary"
                  layout="vertical"
                  icon={btn.icon}
                  label={btn.label}
                  interactive
                  rounded="none"
                  iconRounded="none"
                  size="sm"
                  iconVariant={btn.active ? "primary" : 'ghost'}
                  iconSize='md'
                  variant={btn.active ? 'primary' : 'outline'}
                  shortcutKey={btn.shortcut?.[0]}
                  className={
                    'aspect-square w-full gap-1 p-1 h-auto transition-opacity font-mono ' +
                    (btn.active ? '' : 'opacity-50 hover:opacity-100')
                  }
                >
                </Item>
              </Link>
            )}
          </motion.div>
        ))}
      </motion.div>
    </div>
  )
}
