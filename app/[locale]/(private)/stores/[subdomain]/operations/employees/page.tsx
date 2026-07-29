import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { getStoreEmployeesData } from '@/features/employees/data/get-store-employees.data';
import { getStoreInvitationsData } from '@/features/employees/data/get-store-invitations.data';
import { EmployeesPageContent } from '@/features/employees/components/employees-page-content';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

import type { Metadata } from 'next';

interface EmployeesPageProps {
  params: Promise<{ subdomain: string; locale: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const tTitle = await getTranslations('store.sidebar');

  return {
    title: tTitle('employees'),
  };
}

export default async function EmployeesPage({ params }: EmployeesPageProps) {
  const { subdomain } = await params;
  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

  if (!accessContext) {
    notFound();
  }

  if (
    !accessContext.isOwner &&
    !accessContext.permissions.can_manage_employees
  ) {
    notFound();
  }

  const storeId = accessContext.store.id;

  const [employees, invitations] = await Promise.all([
    getStoreEmployeesData(storeId),
    getStoreInvitationsData(storeId),
  ]);

  return (
    <EmployeesPageContent
      employees={employees}
      invitations={invitations}
      storeId={storeId}
      subdomain={subdomain}
    />
  );
}
