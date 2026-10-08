import * as yup from 'yup';

export const publishLegalContentSchema = yup.object({
    docType: yup.string().oneOf(['TERMS', 'PRIVACY', 'COOKIES']).required(),
    content: yup.string().required().min(1),
});

export interface PublishLegalContentInput {
    docType: 'TERMS' | 'PRIVACY' | 'COOKIES';
    content: string;
}
