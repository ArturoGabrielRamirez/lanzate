import { variantDisplaySku } from '@/features/products/utils/variant-display-sku';
import { prisma } from '@/lib/prisma';

export type EntityRef = { entityType: string; entityId: string };

export function entityLabelKey(ref: EntityRef): string {
  return `${ref.entityType}:${ref.entityId}`;
}

/**
 * Looks up a readable name for activity-log entities, one query per entity type.
 * Entities that no longer exist (or have no readable name) are left out of the map.
 *
 * @returns Map keyed by `entityLabelKey(ref)` ("ORDER:<id>") to a label such as "#0023" or a product name
 */
export async function getEntityLabelsData(refs: EntityRef[]): Promise<Map<string, string>> {
  const labels = new Map<string, string>();
  const idsByType = new Map<string, Set<string>>();

  for (const ref of refs) {
    if (!ref.entityId) continue;
    const ids = idsByType.get(ref.entityType) ?? new Set<string>();
    ids.add(ref.entityId);
    idsByType.set(ref.entityType, ids);
  }

  const idsOf = (type: string) => [...(idsByType.get(type) ?? [])];
  const set = (type: string, id: string, label: string | null | undefined) => {
    if (label) labels.set(entityLabelKey({ entityType: type, entityId: id }), label);
  };

  await Promise.all([
    (async () => {
      const ids = idsOf('ORDER');
      if (ids.length === 0) return;
      const rows = await prisma.order.findMany({ where: { id: { in: ids } }, select: { id: true, saleNumber: true } });
      rows.forEach((r) => set('ORDER', r.id, `#${String(r.saleNumber).padStart(4, '0')}`));
    })(),
    (async () => {
      const ids = idsOf('PRODUCT');
      if (ids.length === 0) return;
      const rows = await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
      rows.forEach((r) => set('PRODUCT', r.id, r.name));
    })(),
    (async () => {
      const ids = idsOf('VARIANT');
      if (ids.length === 0) return;
      const rows = await prisma.productVariant.findMany({
        where: { id: { in: ids } },
        select: { id: true, sku: true, deletedSku: true, product: { select: { name: true } } },
      });
      // An archived variant shows its original SKU (sales-bajo-archived-variant-stock.md)
      rows.forEach((r) => set('VARIANT', r.id, `${r.product.name} · ${variantDisplaySku(r)}`));
    })(),
    (async () => {
      const ids = idsOf('VARIANT');
      if (ids.length === 0) return;
      const rows = await prisma.productVariant.findMany({
        where: { id: { in: ids } },
        select: { id: true, sku: true, deletedSku: true, product: { select: { name: true } } },
      });
      // An archived variant shows its original SKU (sales-bajo-archived-variant-stock.md)
      rows.forEach((r) => set('VARIANT', r.id, `${r.product.name} · ${variantDisplaySku(r)}`));
    })(),
    (async () => {
      const ids = idsOf('BRANCH');
      if (ids.length === 0) return;
      const rows = await prisma.branch.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
      rows.forEach((r) => set('BRANCH', r.id, r.name));
    })(),
    (async () => {
      const ids = idsOf('STORE');
      if (ids.length === 0) return;
      const rows = await prisma.store.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
      rows.forEach((r) => set('STORE', r.id, r.name));
    })(),
    (async () => {
      const ids = idsOf('EMPLOYEE');
      if (ids.length === 0) return;
      // The entity id is a StoreEmployee id, except invited/cancelled entries, which store the StoreInvitation id.
      const [employees, invitations] = await Promise.all([
        prisma.storeEmployee.findMany({
          where: { id: { in: ids } },
          select: { id: true, user: { select: { username: true, displayName: true, email: true, isAnonymized: true } } },
        }),
        prisma.storeInvitation.findMany({ where: { id: { in: ids } }, select: { id: true, email: true } }),
      ]);
      employees.forEach((r) => set('EMPLOYEE', r.id, r.user.isAnonymized ? null : (r.user.displayName ?? r.user.username ?? r.user.email)));
      invitations.forEach((r) => set('EMPLOYEE', r.id, r.email));
    })(),
  ]);

  return labels;
}
