/**
 * Employee Feature Types
 *
 * All types for the store employee management feature.
 * Derived from Prisma types — no manually duplicated interfaces.
 */

import type { SerializedStore } from '@/features/stores/types/store';

import type { AccountType, Prisma, Store, StoreEmployee, StoreEmployeeRole, StoreInvitation } from '@prisma/client';


export type { StoreEmployee, StoreInvitation, Store };
export { StoreEmployeeRole, StoreInvitationStatus } from '@prisma/client';

export type StoreEmployeeWithUser = Prisma.StoreEmployeeGetPayload<{
  include: { user: true };
}>;

export type StoreInvitationWithInviter = Prisma.StoreInvitationGetPayload<{
  include: {
    invitedBy: true;
    store: { select: { name: true; subdomain: true; ownerId: true } };
  };
}>;

export interface EmployeeRecentShiftSummary {
  id: string;
  registerName: string;
  branchName: string;
  openedAt: Date;
  closedAt: Date | null;
  status: 'OPEN' | 'CLOSED' | 'CONFLICT';
}

export interface EmployeeActivitySummary {
  lastLoginAt: Date | null;
  recentShifts: EmployeeRecentShiftSummary[];
}

export type StoreEmployeePermissions = Pick<
  StoreEmployee,
  | 'can_create_orders'
  | 'can_update_orders'
  | 'can_create_products'
  | 'can_update_products'
  | 'can_manage_stock'
  | 'can_approve_batch_adjustments'
  | 'can_process_refunds'
  | 'can_view_reports'
  | 'can_manage_employees'
  | 'can_manage_branches'
  | 'can_manage_store'
  | 'can_manage_promotions'
  | 'can_approve_batch_adjustments'
  | 'can_operate_cash_register'
  | 'can_record_cash_movements'
  | 'can_supervise_cash_registers'
>;

/** Permission checkbox keys of the invite-employee form. */
export type PermissionKey = keyof StoreEmployeePermissions;

/** Values held by the edit-employee form (permissions + role + HR fields). */
export type EditEmployeeFormValues = StoreEmployeePermissions & {
  role: StoreEmployeeRole;
  position: string;
  department: string;
  salary: number | null;
};

export type StoreAccessContext =
  | { store: Store; isOwner: true; permissions: null }
  | { store: Store; isOwner: false; permissions: StoreEmployeePermissions };

/**
 * Lightweight access context for passing to client components (e.g. sidebar).
 * Omits the Store object to avoid Decimal serialization issues.
 */
export type SidebarAccessContext =
  | { isOwner: true; permissions: null }
  | { isOwner: false; permissions: StoreEmployeePermissions };

export interface InsertStoreInvitationPayload extends InviteEmployeePayload {
  storeId: string;
  invitedByUserId: string;
}

export interface InsertStoreEmployeePayload extends InviteEmployeePayload {
  storeId: string;
  userId: string;
  role: StoreEmployeeRole;
  position?: string;
  department?: string;
  salary?: number;
}

export interface InviteEmployeePayload {
  email: string;
  role: import('@prisma/client').StoreEmployeeRole;
  can_create_orders: boolean;
  can_update_orders: boolean;
  can_create_products: boolean;
  can_update_products: boolean;
  can_manage_stock: boolean;
  can_approve_batch_adjustments: boolean;
  can_process_refunds: boolean;
  can_view_reports: boolean;
  can_manage_employees: boolean;
  can_manage_branches: boolean;
  can_manage_store: boolean;
  can_manage_promotions: boolean;
  can_operate_cash_register: boolean;
  can_record_cash_movements: boolean;
  can_supervise_cash_registers: boolean;
}

export interface EditEmployeePayload {
  role: import('@prisma/client').StoreEmployeeRole;
  can_create_orders: boolean;
  can_update_orders: boolean;
  can_create_products: boolean;
  can_update_products: boolean;
  can_manage_stock: boolean;
  can_approve_batch_adjustments: boolean;
  can_process_refunds: boolean;
  can_view_reports: boolean;
  can_manage_employees: boolean;
  can_manage_branches: boolean;
  can_manage_store: boolean;
  can_manage_promotions: boolean;
  can_operate_cash_register: boolean;
  can_record_cash_movements: boolean;
  can_supervise_cash_registers: boolean;
  position?: string;
  department?: string;
  salary?: number | null;
}

export type UserStoreItem = SerializedStore & {
  role: 'OWNER' | 'EMPLOYEE';
};

/** One row of the employees list: an employee of the store or a pending invitation. */
export type EmployeeListRow =
  | { kind: 'employee'; employee: StoreEmployeeWithUser }
  | { kind: 'invitation'; invitation: StoreInvitationWithInviter };

/** Status filter of the employees list: '' = all. */
export type EmployeeListStatusFilter = '' | 'active' | 'inactive' | 'pending';

export interface EmployeeListFilters {
  search?: string;
  /** '' = every role. */
  role?: StoreEmployeeRole | '';
  status?: EmployeeListStatusFilter;
}

export interface EmployeesTableProps {
  /** Employees and pending invitations, already filtered and paginated. */
  rows: EmployeeListRow[];
  subdomain: string;
  isOwner: boolean;
  currentUserId: string;
  summaries?: Record<string, EmployeeActivitySummary>;
}

export interface InviteEmployeeDialogProps {
  storeId: string;
  subdomain: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
}

export interface EditEmployeeDialogProps {
  employee: StoreEmployeeWithUser;
  subdomain: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export interface InvitationAcceptFormProps {
  invitation: StoreInvitationWithInviter;
  token: string;
}

export interface EmployeesPageProps {
  params: Promise<{ subdomain: string; locale: string }>;
}

export interface InvitePageProps {
  params: Promise<{ token: string; locale: string }>;
}

export interface EmployeesPageContentProps {
  employees: StoreEmployeeWithUser[];
  invitations: StoreInvitationWithInviter[];
  storeId: string;
  subdomain: string;
  /** Account type for employee invitation gate limit checking */
  accountType: AccountType;
  isOwner: boolean;
  currentUserId: string;
  /** Rendered above the toolbar (built by the page, e.g. invitations about to expire). */
  banner?: React.ReactNode;
  summaries?: Record<string, EmployeeActivitySummary>;
}

export interface EmployeeRowActionsProps {
  employee: StoreEmployeeWithUser;
  subdomain: string;
  isOwner: boolean;
  isSelf: boolean;
}

export interface EmployeeCardRowProps {
  employee: StoreEmployeeWithUser;
  summary?: EmployeeActivitySummary;
  subdomain: string;
  isOwner: boolean;
  isSelf: boolean;
}

export interface InvitationCardRowProps {
  invitation: StoreInvitationWithInviter;
  subdomain: string;
}

export interface InvitationErrorPageProps {
  message: string;
}

export interface InviteEmployeeContextType {
  isOpen: boolean;
  openDialog: () => void;
  closeDialog: () => void;
}

export interface InvitationRowActionsProps {
  invitation: StoreInvitationWithInviter;
  subdomain: string;
}
