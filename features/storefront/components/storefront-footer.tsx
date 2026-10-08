/**
 * Storefront Footer Component
 *
 * Minimal footer for the public storefront.
 * Only rendered when theme.showFooter is true (controlled by StorefrontLayout parent).
 */

import { getTranslations } from 'next-intl/server';

import { Container } from '@/features/global/components/container';
import { Text } from '@/features/global/components/typography/text/text';
import type { StorefrontFooterProps } from '@/features/storefront/types/storefront.types';

export async function StorefrontFooter({ store }: StorefrontFooterProps) {
    const t = await getTranslations('storefront.footer');
    const currentYear = new Date().getFullYear();

    return (
        <footer
            className="mt-auto border-t"
            style={{
                backgroundColor: 'color-mix(in srgb, var(--sf-text) 3%, var(--sf-bg))',
                borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
            }}
        >
            <Container innerClassName="py-6">
                <Text
                    size='sm'
                    className="text-center"
                    style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}
                >
                    © {currentYear}{' '}
                    <span className="font-medium" style={{ color: 'var(--sf-text)' }}>
                        {store.name}
                    </span>
                    {t('rights')}
                </Text>
            </Container>
        </footer>
    );
}
