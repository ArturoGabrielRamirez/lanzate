import * as yup from 'yup';

import { calculateAge, isAdult, parseBirthDate } from '@/features/legal/utils/age';

/**
 * What the terms gate sends. `birthDate` is only asked when the user has none saved yet.
 * The messages are i18n keys; the form fields translate them.
 */
export const acceptTermsSchema = yup.object({
    birthDate: yup
        .string()
        .defined()
        .test('valid', 'legal.acceptTerms.errors.invalidDate', (value) => !value || parseBirthDate(value) !== null)
        .test('not-future', 'legal.acceptTerms.errors.invalidDate', (value) => {
            if (!value || !parseBirthDate(value)) return true;
            const age = calculateAge(value);
            return age !== null && age >= 0;
        })
        .test('adult', 'legal.acceptTerms.errors.underage', (value) => !value || !parseBirthDate(value) || isAdult(value)),
    confirmed: yup.boolean().oneOf([true], 'legal.acceptTerms.errors.mustConfirm').required('legal.acceptTerms.errors.mustConfirm'),
});
