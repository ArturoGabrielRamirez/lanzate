"use client";

import { motion } from "framer-motion";
import { useTranslations } from "next-intl";

import { Text } from "@/features/global/components/typography/text/text";
import { useReducedMotion } from "@/features/global/hooks/use-reduced-motion";

interface TransferConfirmationSummaryProps {
  quantity: number;
  source: string;
  destination: string;
}

/**
 * TransferConfirmationSummary
 *
 * Shared "N units will move from X to Y" recap shown once every
 * transfer field (variant, source, destination, quantity) is resolved.
 */
export function TransferConfirmationSummary({
  quantity,
  source,
  destination,
}: TransferConfirmationSummaryProps) {
  const t = useTranslations("products.inventory.transfer");
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={prefersReducedMotion ? {} : { opacity: 0, y: -10 }}
      animate={prefersReducedMotion ? {} : { opacity: 1, y: 0 }}
      className="rounded-lg border-2 border-primary/20 bg-linear-to-br from-primary/5 to-primary/10 p-3.5"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <Text size="xs" tone="inherit" leading="relaxed">
        {t("confirmationText", { quantity, source, destination })}
      </Text>
    </motion.div>
  );
}
