import { prisma } from '@/lib/prisma';

/**
 * Verifies a user can access a store by its ID.
 * Accepts both store owners and active employees.
 * Optionally checks a specific employee permission.
 *
 * @returns The store ID if access is granted, null otherwise
 */
export async function verifyStoreAccessByIdData(
  storeId: string,
  userId: string,
  requiredPermission?: string,
): Promise<{ id: string } | null> {
  const store = await prisma.store.findFirst({
    where: { id: storeId },
    select: {
      id: true,
      ownerId: true,
      employees: {
        where: { userId, is_active: true },
        select: { [requiredPermission ?? 'can_manage_branches']: true },
      },
    },
  });

  if (!store) return null;
  if (store.ownerId === userId) return { id: store.id };

  const employee = store.employees[0];
  if (!employee) return null;
  if (requiredPermission && !employee[requiredPermission as keyof typeof employee]) return null;

  return { id: store.id };
}
