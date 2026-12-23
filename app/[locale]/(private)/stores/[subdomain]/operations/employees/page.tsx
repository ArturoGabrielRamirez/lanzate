import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { getSubscriptionByUserEmailData } from '@/features/billing/data/getSubscriptionByUserEmail.data';
import { getEmployeeActivitySummariesAction } from '@/features/employees/actions/get-employee-activity-summaries.action';
import { EmployeesPageContent } from '@/features/employees/components/employees-page-content';
import { getStoreEmployeesData } from '@/features/employees/data/get-store-employees.data';
import { getStoreInvitationsData } from '@/features/employees/data/get-store-invitations.data';
import type { EmployeesPageProps } from '@/features/employees/types';
import { buildEmployeesBanner } from '@/features/employees/utils/build-employees-banner';
import { ListBanner } from '@/features/global/components/list-banner/list-banner';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import { DEFAULT_ACCOUNT_TYPE } from '@/features/subscriptions/config';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const tTitle = await getTranslations('store.sidebar');

  return {
    title: tTitle('employees'),
  };
}

/**
 * Employees Page
 *
 * Server component that displays the store employees management page.
 * Fetches subscription data to pass accountType to InviteEmployeeButtonGate
 * for limit enforcement on employee invitations.
 */
export default async function EmployeesPage({ params }: EmployeesPageProps) {
  const { subdomain, locale } = await params;
  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

  if (!accessContext) {
    notFound();
  }
  if (accessContext.store.deletedAt) notFound();

  if (
    !accessContext.isOwner &&
    !accessContext.permissions.can_manage_employees
  ) {
    return (
      <StoreAccessDenied
        storeName={accessContext.store.name}
        backHref={`/${locale}/stores/${subdomain}`}
      />
    );
  }

  const storeId = accessContext.store.id;

  const [employees, invitations, subscription, t] = await Promise.all([
    getStoreEmployeesData(storeId),
    getStoreInvitationsData(storeId),
    getSubscriptionByUserEmailData(dbUser.email),
    getTranslations('store.employees'),
  ]);
  const summariesResult = await getEmployeeActivitySummariesAction(
    storeId,
    employees.map((employee) => employee.userId),
  );
  const summaries = summariesResult.payload ?? {};

  const accountType = subscription?.accountType ?? DEFAULT_ACCOUNT_TYPE;

  const banner = buildEmployeesBanner(invitations, new Date(), t);

  return (
    <EmployeesPageContent
      employees={employees}
      invitations={invitations}
      summaries={summaries}
      storeId={storeId}
      subdomain={subdomain}
      accountType={accountType}
      isOwner={accessContext.isOwner}
      currentUserId={dbUser.id}
      banner={banner ? <ListBanner {...banner} /> : undefined}
    />
  );
}
