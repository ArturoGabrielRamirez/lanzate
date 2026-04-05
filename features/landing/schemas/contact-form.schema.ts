import * as yup from 'yup';

export const contactFormSchema = yup.object({
  email: yup.string().email().required().trim().lowercase(),
  message: yup.string().required().min(10).trim(),
});
