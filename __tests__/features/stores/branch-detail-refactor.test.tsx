import { describe, expect, it, mock } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { buildBranchActivityHours } from '@/features/stores/utils/branch-today-activity.utils';

import type { Branch } from '@prisma/client';

const orderFindMany = mock(async () => [] as unknown[]);
const activityFindMany = mock(async () => [] as unknown[]);
const activityCount = mock(async () => 0);

mock.module('@/lib/prisma', () => ({
  prisma: {
    order: {
      findMany: orderFindMany,
    },
    activityLog: {
      findMany: activityFindMany,
      count: activityCount,
    },
  },
}));

mock.module('next-intl/server', () => ({
  getTranslations: mock(async (namespace?: string) => {
    return (key: string, values?: Record<string, unknown>) => {
      const fullKey = namespace ? `${namespace}.${key}` : key;
      if (fullKey.endsWith('mapTitle')) return `${values?.branch} map`;
      return fullKey;
    };
  }),
}));

let canManageEmployees = true;
mock.module('@/features/employees/services/get-can-manage-employees.service', () => ({
  getCanManageEmployeesService: async () => canManageEmployees,
}));

mock.module('@/features/stores/components/branch-edit-trigger', () => ({
  BranchEditTrigger: () => <button type="button">Edit</button>,
}));

function createBranch(overrides: Partial<Branch> = {}): Branch {
  return {
    id: 'branch-1',
    name: 'Downtown',
    stockMovedToBranchId: null,
    phone: null,
    email: null,
    address: null,
    openingHours: null,
    isMain: false,
    supportsDelivery: false,
    supportsPickup: true,
    deliveryFlatRate: null,
    deliveryFreeAbove: null,
    storeId: 'store-1',
    createdAt: new Date('2026-04-30T10:00:00.000Z'),
    updatedAt: new Date('2026-04-30T10:00:00.000Z'),
    deletedAt: null,
    ...overrides,
  };
}

describe('branch detail timeline utilities', () => {
  it('groups only provided branch orders by hour inside the configured schedule', () => {
    const hours = buildBranchActivityHours(
      [
        {
          id: 'order-1',
          saleNumber: 1,
          customerName: 'Ada',
          total: 100,
          currency: 'ARS',
          lifecycleStatus: 'OPEN',
          paymentStatus: 'UNPAID',
          createdAt: '2026-04-30T09:15:00.000Z',
          itemCount: 1,
          pickupFromBranchName: null,
        },
        {
          id: 'order-2',
          saleNumber: 2,
          customerName: 'Grace',
          total: 200,
          currency: 'ARS',
          lifecycleStatus: 'OPEN',
          paymentStatus: 'PAID',
          createdAt: '2026-04-30T09:45:00.000Z',
          itemCount: 2,
          pickupFromBranchName: null,
        },
      ],
      {
        isOpen24Hours: false,
        schedules: [{ days: ['thursday'], openTime: '08:00', closeTime: '18:00' }],
      },
      new Date('2026-04-30T12:00:00.000Z'),
    );

    expect(hours[0]?.hour).toBe(8);
    expect(hours.at(-1)?.hour).toBe(18);
    expect(hours.find((hour) => hour.hour === 9)?.orders).toHaveLength(2);
  });
});

describe('getBranchActivityLogsData', () => {
  it('includes direct branch logs and order logs for orders from the same branch', async () => {
    const { getBranchActivityLogsData } = await import(
      '@/features/stores/data/get-branch-activity-logs.data'
    );

    orderFindMany.mockResolvedValueOnce([{ id: 'order-1' }, { id: 'order-2' }]);
    activityFindMany.mockResolvedValueOnce([]);
    activityCount.mockResolvedValueOnce(0);

    await getBranchActivityLogsData({
      branchId: 'branch-1',
      storeId: 'store-1',
      page: 1,
      pageSize: 5,
    });

    const findCall = (activityFindMany.mock.calls as unknown as unknown[][])[0]?.[0] as unknown as {
      where: { OR: Array<Record<string, unknown>> };
    };

    expect(findCall.where.OR).toContainEqual({
      entityType: ENTITY_TYPES.BRANCH,
      entityId: 'branch-1',
    });
    expect(findCall.where.OR).toContainEqual({
      entityType: ENTITY_TYPES.ORDER,
      entityId: { in: ['order-1', 'order-2'] },
    });
  });
});

describe('branch detail cards', () => {
  it('renders a map embed when the branch has an address', async () => {
    const { BranchHeroCard } = await import('@/features/stores/components/branch-hero-card');

    const element = await BranchHeroCard({
      branchName: 'Downtown',
      address: 'Corrientes 123, Buenos Aires',
    });

    const html = renderToStaticMarkup(element);
    expect(html).toContain('maps.google.com/maps?q=Corrientes%20123%2C%20Buenos%20Aires&amp;output=embed');
  });

  it('renders the no-address overlay when no address is configured', async () => {
    const { BranchHeroCard } = await import('@/features/stores/components/branch-hero-card');

    const element = await BranchHeroCard({
      branchName: 'Downtown',
      address: null,
    });

    const html = renderToStaticMarkup(element);
    expect(html).toContain('store.branches.detail.location.noAddressOverlay');
  });

  it('renders the employees card as information, with the link only for who can manage employees', async () => {
    const { BranchEmployeesInfoCard } = await import(
      '@/features/stores/components/branch-employees-info-card'
    );

    canManageEmployees = true;
    const withLink = renderToStaticMarkup(await BranchEmployeesInfoCard({ subdomain: 'shop' }));
    expect(withLink).toContain('store.branches.detail.employees.infoTitle');
    expect(withLink).toContain('store.branches.detail.employees.infoDescription');
    expect(withLink).toContain('href="/stores/shop/operations/employees"');
    expect(withLink).not.toContain('placeholderName');

    canManageEmployees = false;
    const withoutLink = renderToStaticMarkup(await BranchEmployeesInfoCard({ subdomain: 'shop' }));
    expect(withoutLink).toContain('store.branches.detail.employees.infoTitle');
    expect(withoutLink).not.toContain('operations/employees');
  });
});
