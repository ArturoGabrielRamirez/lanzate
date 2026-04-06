'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { MailIcon, MessageSquareIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { InputField } from '@/features/global/components/form';
import { Form } from '@/features/global/components/form';
import { sendContactMessageAction } from '@/features/landing/actions/send-contact-message.action';
import { contactFormSchema } from '@/features/landing/schemas/contact-form.schema';
import type { ContactFormInput } from '@/features/landing/types/contact-form.types';

interface ContactFormProps {
  onSuccess?: () => void;
  className?: string;
}

export function ContactForm({ onSuccess, className }: ContactFormProps) {
  const t = useTranslations('sections.contact.form');

  return (
    <Form<ContactFormInput>
      resolver={yupResolver(contactFormSchema)}
      formAction={sendContactMessageAction}
      successMessage={t('success')}
      loadingMessage={t('loading')}
      contentButton={t('submit')}
      onSuccess={onSuccess}
      resetOnSuccess
      className={className}
    >
      <InputField
        name="email"
        label={t('email.label')}
        placeholder={t('email.placeholder')}
        type="email"
        inputMode="email"
        startIcon={<MailIcon />}
        isRequired
        className='dark:bg-input! bg-card/75'
      />
      <InputField
        name="message"
        label={t('message.label')}
        placeholder={t('message.placeholder')}
        as="textarea"
        rows={4}
        startIcon={<MessageSquareIcon />}
        className='dark:bg-input! bg-card/75'
        isRequired
      />
    </Form>
  );
}
