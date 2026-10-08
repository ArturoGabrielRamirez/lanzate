import * as yup from 'yup';

export const storeThemeSchema = yup.object({
    name: yup.string().required().min(1).max(60),
    primaryColor: yup.string().required(),
    backgroundColor: yup.string().required(),
    textColor: yup.string().required(),
    borderRadius: yup.string().required(),
    fontFamily: yup.string().required(),
    headerLayout: yup.string().required(),
    showHeaderLogo: yup.boolean().required(),
    showFooter: yup.boolean().required(),
});

export type ThemeFormValues = yup.InferType<typeof storeThemeSchema>;
