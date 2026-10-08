import { LegalPageShell } from '@/features/legal/components/legal-page-shell';
import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';

export default async function TermsAndConditionsPage() {
    const content = await getLegalContentService('TERMS');
    return <LegalPageShell title="Términos y Condiciones" content={content} />;
}
