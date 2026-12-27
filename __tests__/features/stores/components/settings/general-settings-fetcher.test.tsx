/**
 * GeneralSettingsFetcher and getStoreGeneralSettingsData (settings reorganization, stage 7)
 *
 * The data function now also selects name and description. The fetcher takes the result apart: the
 * access switches (GeneralSettingsContent) get only { isEnabled, storefrontEnabled } so that
 * handleToggle can never send name or description to the switches action; the new card gets only
 * { name, description }. Prisma, the data barrel, billing/quota and the child components are mocked.
 */
import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

import type { ReactElement, ReactNode } from 'react';


let storeRow: Record<string, unknown> | null = null;
const findUniqueCalls: Array<Record<string, unknown>> = [];
mock.module('@/lib/prisma', () => ({
  prisma: {
    store: {
      findUnique: async (args: Record<string, unknown>) => {
        findUniqueCalls.push(args);
        return storeRow;
      },
    },
  },
}));

const redirects: string[] = [];
mock.module('next/navigation', () => ({
  redirect: (url: string) => {
    redirects.push(url);
    throw new Error('NEXT_REDIRECT');
  },
}));
mock.module('next-intl/server', () => ({ getLocale: async () => 'es' }));

mock.module('@/features/billing/data/getSubscriptionByUserId.data', () => ({
  getSubscriptionByUserIdData: async () => ({ accountType: 'FREE' }),
}));
mock.module('@/features/ai-assistant/services/check-quota.service', () => ({
  checkQuotaService: async () => ({ remaining: 3 }),
}));

function GeneralSettingsContentStub() {
  return null;
}
function StoreBasicInfoCardStub() {
  return null;
}
function WhatsappConnectCardStub() {
  return null;
}
mock.module('@/features/stores/components/settings/general/general-settings-content', () => ({
  GeneralSettingsContent: GeneralSettingsContentStub,
}));
mock.module('@/features/stores/components/settings/general/store-basic-info-card', () => ({
  StoreBasicInfoCard: StoreBasicInfoCardStub,
}));
mock.module('@/features/whatsapp-bot/components', () =>
  mockBarrelExports('features/whatsapp-bot/components/index.ts', { WhatsappConnectCard: WhatsappConnectCardStub }),
);

let settings: Record<string, unknown> | null = null;
mock.module('@/features/stores/data', () =>
  mockBarrelExports('features/stores/data/index.ts', { getStoreGeneralSettingsData: async () => settings }),
);

const { GeneralSettingsFetcher } = await import('@/features/stores/components/settings/general/general-settings-fetcher');
const { getStoreGeneralSettingsData } = await import('@/features/stores/data/get-store-general-settings.data');

type Child = ReactElement<Record<string, unknown> & { children?: ReactNode }>;

function childrenOf(element: ReactElement): Child[] {
  const children = (element.props as { children?: ReactNode }).children;
  return (Array.isArray(children) ? children : [children]).filter(Boolean) as Child[];
}

beforeEach(() => {
  findUniqueCalls.length = 0;
  redirects.length = 0;
  storeRow = { ownerId: 'owner-1', subdomain: 'kiosco' };
  settings = { isEnabled: true, storefrontEnabled: false, name: 'Kiosco', description: 'Vendemos de todo' };
});

describe('GeneralSettingsFetcher', () => {
  it('passes only the two switches to GeneralSettingsContent', async () => {
    const tree = await GeneralSettingsFetcher({ storeId: 'store-1' });
    const content = childrenOf(tree).find((child) => child.type === GeneralSettingsContentStub);

    expect(content).toBeDefined();
    expect(content!.props.storeId).toBe('store-1');
    expect(content!.props.initialSettings).toEqual({ isEnabled: true, storefrontEnabled: false });
    expect(Object.keys(content!.props.initialSettings as object).sort()).toEqual(['isEnabled', 'storefrontEnabled']);
  });

  it('passes only name and description to the card', async () => {
    const tree = await GeneralSettingsFetcher({ storeId: 'store-1' });
    const card = childrenOf(tree).find((child) => child.type === StoreBasicInfoCardStub);

    expect(card).toBeDefined();
    expect(card!.props.storeId).toBe('store-1');
    expect(card!.props.initialValues).toEqual({ name: 'Kiosco', description: 'Vendemos de todo' });
  });

  it('passes a null description through', async () => {
    settings = { isEnabled: true, storefrontEnabled: true, name: 'Kiosco', description: null };
    const tree = await GeneralSettingsFetcher({ storeId: 'store-1' });
    const card = childrenOf(tree).find((child) => child.type === StoreBasicInfoCardStub);
    expect(card!.props.initialValues).toEqual({ name: 'Kiosco', description: null });
  });

  it('puts the card above the access switches and keeps the WhatsApp card at the end', async () => {
    const tree = await GeneralSettingsFetcher({ storeId: 'store-1' });
    const types = childrenOf(tree).map((child) => child.type);
    expect(types).toEqual([StoreBasicInfoCardStub, GeneralSettingsContentStub, WhatsappConnectCardStub]);
  });

  it('redirects to the stores list when the settings are not found', async () => {
    settings = null;
    let thrown: unknown = null;
    try {
      await GeneralSettingsFetcher({ storeId: 'store-1' });
    } catch (error) {
      thrown = error;
    }
    expect((thrown as Error).message).toBe('NEXT_REDIRECT');
    expect(redirects).toEqual(['/es/stores']);
  });
});

describe('getStoreGeneralSettingsData', () => {
  it('selects the switches plus name and description, by store id', async () => {
    storeRow = { isEnabled: false, storefrontEnabled: true, name: 'Kiosco', description: null };
    await getStoreGeneralSettingsData('store-1');

    expect(findUniqueCalls[0]).toEqual({
      where: { id: 'store-1' },
      select: { isEnabled: true, storefrontEnabled: true, name: true, description: true },
    });
  });

  it('returns exactly isEnabled, storefrontEnabled, name and description', async () => {
    storeRow = { isEnabled: false, storefrontEnabled: true, name: 'Kiosco', description: 'Hola', ownerId: 'x' };
    const result = await getStoreGeneralSettingsData('store-1');

    expect(result).toEqual({ isEnabled: false, storefrontEnabled: true, name: 'Kiosco', description: 'Hola' });
  });

  it('returns null when the store does not exist', async () => {
    storeRow = null;
    expect(await getStoreGeneralSettingsData('missing')).toBeNull();
  });
});
