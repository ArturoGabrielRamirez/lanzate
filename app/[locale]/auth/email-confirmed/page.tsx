import { EmailConfirmedHandler } from "@/features/auth/components";

export const dynamic = 'force-dynamic';

/**
 * Email Confirmed Page
 *
 * Standalone page rendered when the user clicks a Supabase email change
 * confirmation link. Sits outside the [locale] route group so it receives
 * the raw hash fragment from Supabase without locale routing interference.
 *
 * The EmailConfirmedHandler client component reads the URL hash, sets the
 * session, and records the confirmation step in the database.
 */
export default function EmailConfirmedPage() {
  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#1a1a1a] rounded-2xl p-8 shadow-xl">
        {/* Logo / Brand header */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <span className="text-2xl font-bold text-[#e56c43]">Lanzate</span>
        </div>

        <EmailConfirmedHandler />
      </div>
    </div>
  );
}
