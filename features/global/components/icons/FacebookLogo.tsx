/**
 * Facebook Logo Component
 *
 * Displays the official Facebook "f" mark SVG, commonly used in OAuth buttons
 * and Facebook-related integrations throughout the application.
 *
 * The logo uses em units for sizing, making it scale with the parent's font size.
 * It uses the official Facebook brand blue (#1877F2).
 *
 * @param className - Optional CSS classes for styling (e.g., size, margins)
 *
 * @example
 * ```tsx
 * import { FacebookLogo } from '@/features/global/components/icons/FacebookLogo';
 *
 * // In a button
 * <Button>
 *   <FacebookLogo className="h-5 w-5 mr-2" />
 *   Sign in with Facebook
 * </Button>
 *
 * // Large logo
 * <FacebookLogo className="h-12 w-12" />
 * ```
 */
export function FacebookLogo({ className }: { className?: string }) {
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.313 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.268h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"
        fill="#1877F2"
      />
    </svg>
  );
}
