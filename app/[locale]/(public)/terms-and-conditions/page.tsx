import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';
import { LegalPageShell } from '@/features/legal/components/legal-page-shell';

export default async function TermsAndConditionsPage() {
    const content = await getLegalContentService('TERMS');
    return <LegalPageShell title="Términos y Condiciones" content={content} />;
}
