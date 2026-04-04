"use client"

import { Edit } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as motion from 'motion/react-client'
import React from 'react'

import { Button } from '@/features/global/components/button/button'

export const SummaryEditButton = React.forwardRef<
  HTMLButtonElement,
  React.ComponentPropsWithoutRef<typeof Button>
>((props, ref) => (
  <AnimatePresence>
    <motion.div
      key="edit-btn"
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      transition={{ duration: 0.12 }}
    >
      <Button ref={ref} size="icon-xs" variant="outline" {...props}>
        <Edit />
      </Button>
    </motion.div>
  </AnimatePresence>
))
SummaryEditButton.displayName = 'SummaryEditButton'
