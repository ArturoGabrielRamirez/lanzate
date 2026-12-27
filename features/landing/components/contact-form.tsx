'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { MailIcon, MessageSquareIcon, UserIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Form, InputField, SelectField } from '@/features/global/components/form';
import { sendContactMessageAction } from '@/features/landing/actions/send-contact-message.action';
import { contactFormSchema } from '@/features/landing/schemas/contact-form.schema';
import type { ContactFormInput, ContactFormProps } from '@/features/landing/types/contact-form.types';

const CATEGORY_VALUES = [
  'technical',
  'products',
  'ecommerce',
  'subdomain',
  'billing',
  'integrations',
  'general',
] as const;

export function ContactForm({ onSuccess, className, inDialog = false }: ContactFormProps) {
  const t = useTranslations('sections.contact.form');

  return (
    <Form<ContactFormInput>
      resolver={yupResolver(contactFormSchema)}
      formAction={sendContactMessageAction}
      successMessage={t('success')}
      loadingMessage={t('loading')}
      contentButton={t('submit')}
      footer={inDialog ? 'dialog' : 'inline'}
      submitAction="confirm"
      onSuccess={onSuccess}
      resetOnSuccess
      className={className}
    >
      <InputField
        name="name"
        label={t('name.label')}
        placeholder={t('name.placeholder')}
        type="text"
        startIcon={<UserIcon />}
        isRequired
        variant="surface"
      />
      <InputField
        name="email"
        label={t('email.label')}
        placeholder={t('email.placeholder')}
        type="email"
        inputMode="email"
        startIcon={<MailIcon />}
        isRequired
        variant="surface"
      />
      <SelectField
        name="category"
        label={t('category.label')}
        placeholder={t('category.placeholder')}
        options={CATEGORY_VALUES.map((value) => ({ value, label: t(`categoryOptions.${value}`) }))}
        variant="surface"
      />
      <InputField
        name="message"
        label={t('message.label')}
        placeholder={t('message.placeholder')}
        as="textarea"
        rows={4}
        startIcon={<MessageSquareIcon />}
        variant="surface"
        isRequired
      />
    </Form>
  );
}
