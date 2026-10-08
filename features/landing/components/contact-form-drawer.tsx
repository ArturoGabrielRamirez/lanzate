'use client';

import { SendIcon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { ContactForm } from '@/features/landing/components/contact-form';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/features/shadcn/components/ui/drawer';

interface ContactFormDrawerProps {
  ctaLabel: string;
  drawerTitle: string;
}

export function ContactFormDrawer({ ctaLabel, drawerTitle }: ContactFormDrawerProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="default"
        size="lg"
        endIcon={<SendIcon />}
        onClick={() => setOpen(true)}
      >
        {ctaLabel}
      </Button>

      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <DrawerHeader className="flex items-center justify-between">
            <DrawerTitle>{drawerTitle}</DrawerTitle>
            <DrawerClose asChild>
              <Button variant="ghost" size="sm">✕</Button>
            </DrawerClose>
          </DrawerHeader>
          <div className="px-4 pb-8">
            <ContactForm onSuccess={() => setOpen(false)} />
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}
