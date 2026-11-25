'use client';

import { SendIcon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/features/global/components/dialog/dialog';
import { ContactForm } from '@/features/landing/components/contact-form';
import type { ContactFormDialogProps } from '@/features/landing/types/contact-form.types';

export function ContactFormDialog({ ctaLabel, dialogTitle, dialogDescription }: ContactFormDialogProps) {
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

      <Dialog responsive="drawer-mobile" open={open} onOpenChange={setOpen}>
        <DialogContent size="md" className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{dialogTitle}</DialogTitle>
            <DialogDescription>{dialogDescription}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <ContactForm inDialog onSuccess={() => setOpen(false)} />
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}
