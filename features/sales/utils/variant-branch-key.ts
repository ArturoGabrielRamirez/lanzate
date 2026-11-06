/** Map key for a variant at a branch. */
export function variantBranchKey(variantId: string, branchId: string): string {
  return `${variantId}:${branchId}`
}
