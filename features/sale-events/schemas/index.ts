/**
 * Sale Events Schemas Barrel Export
 */

export {
  createSaleEventSchema,
  editSaleEventSchema,
} from '@/features/sale-events/schemas/sale-event.schema';

export type {
  CreateSaleEventInput,
  EditSaleEventInput,
} from '@/features/sale-events/schemas/sale-event.schema';

export {
  generateFlyerSchema,
} from '@/features/sale-events/schemas/generate-flyer.schema';

export type {
  GenerateFlyerInput,
} from '@/features/sale-events/schemas/generate-flyer.schema';
