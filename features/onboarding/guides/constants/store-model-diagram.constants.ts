import {
  AddressSpot,
  CounterSpot,
  DeliverySpot,
  HoursSpot,
  PickupSpot,
  StockSpot,
} from '@/features/onboarding/guides/components/pana-spots';
import type { StoreModelBranchItemConfig, StoreModelPart } from '@/features/onboarding/guides/types/guides.types';

/** Order of the tour: the store first, then the two things that hang from it. */
export const STORE_MODEL_PARTS: readonly StoreModelPart[] = ['store', 'branch', 'register'];

/** How long the tour stays on each part (ms). The register is longer: its sample register fills row by row. */
export const STORE_MODEL_STEP_MS: Record<StoreModelPart, number> = {
  store: 3200,
  branch: 3600,
  register: 4600,
};

/** Pause between two rows of the sample register while it fills (s). */
export const STORE_MODEL_LEDGER_ROW_DELAY_S = 0.8;

/** Always an even count (3 x 2 grid): the counter is the one that is always on. */
export const STORE_MODEL_BRANCH_ITEMS: readonly StoreModelBranchItemConfig[] = [
  { key: 'address', Spot: AddressSpot },
  { key: 'hours', Spot: HoursSpot },
  { key: 'stock', Spot: StockSpot },
  { key: 'delivery', Spot: DeliverySpot },
  { key: 'pickup', Spot: PickupSpot },
  { key: 'counter', Spot: CounterSpot },
];

/** Sample amounts of the register (opening + sales - money taken out, such as a supplier payment = what should be there). */
export const STORE_MODEL_LEDGER = {
  opening: 20000,
  sales: 8500,
  supplier: 3000,
} as const;

/** Grid of the branch and register cards; the connector lines land on the center of each column. */
export const STORE_MODEL_CARDS_GRID_CLASSNAME = 'grid grid-cols-[1.55fr_1fr] gap-2.5';

/** x (0..100) where each connector line lands: the center of the branch and register columns. */
export const STORE_MODEL_LINE_X = { branch: 30, register: 81 } as const;
