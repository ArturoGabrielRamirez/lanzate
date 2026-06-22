import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';
import { LegalPageShell } from '@/features/legal/components/legal-page-shell';

export default async function PrivacyPolicyPage() {
    const content = await getLegalContentService('PRIVACY');
    return <LegalPageShell title="Política de Privacidad" content={content} />;
}
