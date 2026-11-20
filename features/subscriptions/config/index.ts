// Message constants
export {
  SUBSCRIPTION_SUCCESS_MESSAGES,
  SUBSCRIPTION_ERROR_MESSAGES,
} from '@/features/subscriptions/config/messages.constants';

// Account limits constants
export { ACCOUNT_LIMITS } from '@/features/subscriptions/config/accountLimits.constants';

export type { AccountLimits } from '@/features/subscriptions/types/subscription';

// Account limits utilities
export {
  getStoreLimit,
  hasReachedStoreLimit,
  getProductAttributeLimit,
  hasExceededAttributeLimit,
  getProductsPerStoreLimit,
  hasReachedProductsPerStoreLimit,
  getBranchesPerStoreLimit,
  hasReachedBranchesPerStoreLimit,
  getEmployeesPerStoreLimit,
  hasReachedEmployeesPerStoreLimit,
  getCashRegistersPerBranchLimit,
  hasReachedCashRegistersPerBranchLimit,
  getAiCallsPerMonthLimit,
  getAiTokensPerMonthLimit,
} from '@/features/subscriptions/config/accountLimits.utils';

// Plan pricing constants
export {
  PLAN_CONFIG,
  PAID_PLANS,
  ACCOUNT_TYPES,
  DEFAULT_ACCOUNT_TYPE,
  PLAN_HIERARCHY,
} from '@/features/subscriptions/config/planPricing.constants';

export type {
  PlanConfig,
  PaidPlan,
} from '@/features/subscriptions/types/subscription';

// Plan pricing utilities
export {
  getPlanPrice,
  getPlanDisplayName,
  getPlanCurrency,
  getPlanBillingFrequency,
  getPlanConfig,
  isPaidPlan,
  getPaidPlans,
  isFreePlan,
  isProPlan,
  isEnterprisePlan,
  getDefaultAccountType,
  getPlanHierarchyLevel,
  canUpgradeTo,
} from '@/features/subscriptions/config/planPricing.utils';
