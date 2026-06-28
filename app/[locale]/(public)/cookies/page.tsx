import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';
import { LegalPageShell } from '@/features/legal/components/legal-page-shell';

export default async function CookiesPolicyPage() {
    const content = await getLegalContentService('COOKIES');
    return <LegalPageShell title="Política de Cookies" content={content} />;
}
