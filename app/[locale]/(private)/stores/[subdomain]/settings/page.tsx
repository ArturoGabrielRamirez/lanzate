import { redirect } from "next/navigation";

import type { StorefrontPageProps } from "@/features/stores/types";

/**
 * Bare /settings has no page of its own: send the user to the first section.
 */
export default async function StoreSettingsIndexPage({ params }: StorefrontPageProps) {
  const { subdomain, locale } = await params;
  redirect(`/${locale}/stores/${subdomain}/settings/general`);
}
