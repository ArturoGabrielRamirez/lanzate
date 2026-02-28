/**
 * Scan Product Types
 *
 * Type definitions for the AI-powered product scanning feature.
 * Covers the result structure, input, component props, and internal UI phases.
 */

/**
 * Result returned by the AI after analyzing a product photo.
 */
export interface ScanProductResult {
  /** Human-readable product identification, e.g. "una lata de Coca-Cola 350ml" */
  identifiedAs: string;
  confidence: 'high' | 'medium' | 'low';
  name: string;
  description: string;
  brand: string;
  estimatedPrice: number | null;
  /** Suggested variant options, e.g. [{ optionName: "Sabor", values: ["Regular", "Zero"] }] */
  suggestedVariants: Array<{ optionName: string; values: string[] }>;
}

/**
 * Input accepted by the scan product service layer.
 */
export interface ScanProductInput {
  file: File;
}

/**
 * Props for the ScanProductContent dialog component.
 */
export interface ScanProductContentProps {
  onComplete: (result: ScanProductResult) => void;
  /** Callback to go back to the method selection menu */
  onGoBack: () => void;
  /** Callback to close the popup entirely */
  onCancel: () => void;
}

/**
 * Internal sub-phases of the scan product flow.
 */
export type ScanPhase = 'camera' | 'processing' | 'confirm';
