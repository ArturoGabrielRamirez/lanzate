/**
 * AI Create Product Types
 *
 * Type definitions for the AI-powered product creation from text description feature.
 */

import type { ScanProductResult } from '@/features/products/types/scan-product.types';

/**
 * Input accepted by the AI create product service layer.
 */
export interface AiCreateProductInput {
  description: string;
}

/**
 * Props for the AiCreateProductContent dialog component.
 */
export interface AiCreateProductContentProps {
  onComplete: (result: ScanProductResult) => void;
  /** Callback to go back to the method selection menu */
  onGoBack: () => void;
  /** Callback to close the popup entirely */
  onCancel: () => void;
}

/**
 * Internal sub-phases of the AI create product flow.
 */
export type AiCreateProductPhase = 'input' | 'processing';
