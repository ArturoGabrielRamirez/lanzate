'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { MailIcon, MessageSquareIcon, UserIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Controller } from 'react-hook-form';

import { InputField } from '@/features/global/components/form';
import { Form } from '@/features/global/components/form';
import { sendContactMessageAction } from '@/features/landing/actions/send-contact-message.action';
import { contactFormSchema } from '@/features/landing/schemas/contact-form.schema';
import type { ContactFormInput, ContactFormProps } from '@/features/landing/types/contact-form.types';
import { Field, FieldError, FieldLabel } from '@/features/shadcn/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/features/shadcn/components/ui/select';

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
        className='dark:bg-input! bg-card/75'
      />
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
      <Controller
        name="category"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="category">{t('category.label')}</FieldLabel>
            <Select
              value={field.value ?? ''}
              onValueChange={field.onChange}
            >
              <SelectTrigger
                id="category"
                className='dark:bg-input! bg-card/75'
              >
                <SelectValue placeholder={t('category.placeholder')} />
              </SelectTrigger>
              <SelectContent>
                {CATEGORY_VALUES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`categoryOptions.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldState.invalid && fieldState.error?.message && (
              <FieldError errors={[{ message: fieldState.error.message }]} />
            )}
          </Field>
        )}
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
