/**
 * Activity Log Display Utils
 * 
 * Utility functions for formatting and displaying activity log data.
 */

/**
 * Truncates an id to its first 8 characters followed by an ellipsis.
 * 
 * @param id - The ID to truncate
 * @param length - The number of characters to keep (default: 8)
 * @returns The truncated ID or the original ID if it's shorter than length
 */
export function truncateId(id: string, length = 8): string {
  return id.length > length ? `${id.slice(0, length)}…` : id;
}
