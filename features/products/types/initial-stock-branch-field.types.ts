export interface InitialStockBranchOption {
  id: string;
  name: string;
  isMain?: boolean;
}

export interface InitialStockBranchFieldProps {
  /** The live branches of the store. The field only makes sense with more than one. */
  branches: InitialStockBranchOption[];
  /** The chosen branch; null = nothing chosen yet, which means the main branch. */
  value: string | null;
  onChange: (branchId: string) => void;
}
