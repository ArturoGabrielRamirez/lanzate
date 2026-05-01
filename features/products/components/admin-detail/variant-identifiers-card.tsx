"use client";

import { Hash } from "lucide-react";
import ReactBarcode from "react-barcode";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { CopyButton } from "@/features/global/components/button/copy-button";
import { Item } from "@/features/global/components/item/item";
import { Text } from "@/features/global/components/typography/text/text";
import type { VariantIdentifiersCardProps } from "@/features/products/types/components";

/**
 * VariantIdentifiersCard
 *
 * Shows the variant's SKU and barcode with inline copy buttons, plus a
 * visual barcode representation at the bottom.
 *
 * Barcode rendering: install `react-barcode` (bun add react-barcode) and
 * replace the placeholder below with:
 *   import ReactBarcode from 'react-barcode';
 *   <ReactBarcode value={variant.barcode} width={1.5} height={48} displayValue={false} />
 */
export function VariantIdentifiersCard({
  variant,
}: VariantIdentifiersCardProps) {
  return (
    <BaseCard grainy divided rounded="md" size="sm" padding="none">
      <BaseCardHeader
        icon={<Hash className="h-4 w-4" />}
        title="Identificadores"
      />

      <BaseCardContent className="flex flex-col gap-2 grow">
        {/* SKU row */}
        <Item
          layout="horizontal"
          variant="ghost"
          padding="none"
          className="px-2"
          rounded="md"
          label="SKU"
          suffix={
            <div className="flex items-center gap-1.5">
              <Text>{variant.sku}</Text>
              <CopyButton
                value={variant.sku}
                variant="outline"
                size={"icon-xs"}
              />
            </div>
          }
        />

        {/* Barcode row */}
        <Item
          layout="horizontal"
          variant="ghost"
          padding="none"
          className="px-2"
          rounded="md"
          label="Barcode"
          suffix={
            variant.barcode ? (
              <div className="flex items-center gap-1.5">
                <Text className="font-mono">{variant.barcode}</Text>
                <CopyButton value={variant.barcode} />
              </div>
            ) : (
              <Text className="text-muted-foreground">—</Text>
            )
          }
        />

        {/* Barcode visual */}
        {variant.barcode ? (
          <div className="flex justify-center rounded-md overflow-hidden [&_svg]:dark:invert">
            <ReactBarcode
              value={variant.barcode}
              width={1.5}
              height={60}
              displayValue={false}
              background="transparent"
              lineColor="#000000"
              margin={0}
            />
          </div>
        ) : (
          <div className="flex items-center justify-center rounded-md border border-dashed bg-muted/20 py-5">
            <Text className="text-muted-foreground/50">
              Sin código de barras
            </Text>
          </div>
        )}
      </BaseCardContent>
    </BaseCard>
  );
}
