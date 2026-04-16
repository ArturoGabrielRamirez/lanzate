import * as yup from 'yup';

export const contactFormSchema = yup.object({
  name: yup.string().required().min(2).trim(),
  email: yup.string().email().required().trim().lowercase(),
  category: yup
    .string()
    .required()
    .oneOf(['technical', 'products', 'ecommerce', 'subdomain', 'billing', 'integrations', 'general']),
  message: yup.string().required().min(10).trim(),
});
