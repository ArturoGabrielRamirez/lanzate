import { LegalPageShell } from '@/features/legal/components/legal-page-shell';
import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';

export default async function PrivacyPolicyPage() {
    const content = await getLegalContentService('PRIVACY');
    return <LegalPageShell title="Política de Privacidad" content={content} />;
}
