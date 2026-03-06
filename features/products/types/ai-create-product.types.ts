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
 * Minimal token usage metadata returned by AI SDK calls.
 */
export interface AiSdkUsage {
  totalTokens?: number;
}

/**
 * Generic AI data-layer result wrapper including optional usage info.
 */
export interface AiDataResult<T> {
  output: T;
  usage: AiSdkUsage | null;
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
