import { LegalPageShell } from '@/features/legal/components/legal-page-shell';
import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';

export default async function CookiesPolicyPage() {
    const content = await getLegalContentService('COOKIES');
    return <LegalPageShell title="Política de Cookies" content={content} />;
}
