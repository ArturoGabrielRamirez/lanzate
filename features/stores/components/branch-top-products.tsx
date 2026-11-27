import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Avatar } from "@/features/global/components/avatar/avatar";
import { Badge } from "@/features/global/components/badge/badge";
import { Item } from "@/features/global/components/item/item";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { getBranchTopProductsAction } from "@/features/stores/actions/get-branch-top-products.action";
import { BRANCH_TOP_PRODUCTS_DEFAULT_LIMIT } from "@/features/stores/constants";
import type { BranchTopProductsProps } from "@/features/stores/types";

export async function BranchTopProducts(
    { branchId, subdomain, limit = BRANCH_TOP_PRODUCTS_DEFAULT_LIMIT, showHeader = true }: BranchTopProductsProps,
) {
    const t = await getTranslations("store.branches.detail.topProducts");

    const result = await getBranchTopProductsAction({ branchId, limit });
    if (result.hasError || !result.payload) return null;

    const products = result.payload;

    return (
        <section className="flex flex-col gap-3">
            {showHeader && (
                <div className="flex items-baseline gap-2">
                    <Title size="xs">{t("sectionTitle")}</Title>
                    <Text size="2xs" className="text-muted-foreground">{t("sectionSubtitle")}</Text>
                </div>
            )}

            {products.length === 0 ? (
                <Item size="lg" rounded="md" className="opacity-60 hover:opacity-100">
                    <div className="flex flex-col items-center gap-1.5 mx-auto">
                        <Text size="sm" weight="normal" className="text-muted-foreground text-center">
                            {t("emptyState")}
                        </Text>
                        <Link
                            href={`/stores/${subdomain}/products`}
                            className="text-xs text-primary hover:underline"
                        >
                            {t("goToProducts")}
                        </Link>
                    </div>
                </Item>
            ) : (
                products.map((product) => (
                    <Item
                        key={product.productId}
                        variant="primary"
                        padding="sm"
                        rounded="md"
                        icon={
                            <Avatar
                                src={product.imageUrl ?? undefined}
                                alt={product.name}
                                size="sm"
                                shape="square"
                            >
                                {product.name.charAt(0)}
                            </Avatar>
                        }
                        label={
                            <Link
                                href={`/stores/${subdomain}/products/${product.productId}`}
                                className="hover:underline"
                            >
                                {product.name}
                            </Link>
                        }
                        description={[
                            product.brand,
                            t("variantCount", { count: product.variantCount }),
                        ].filter(Boolean).join(" · ")}
                        suffix={
                            <div className="flex items-center gap-1.5">
                                <Badge
                                    variant={
                                        product.hasOutOfStock
                                            ? "destructive"
                                            : product.hasLowStock
                                                ? "outline"
                                                : "secondary"
                                    }
                                    size="sm"
                                >
                                    {t("units", { count: product.totalStock })}
                                </Badge>
                            </div>
                        }
                    />
                ))
            )}
        </section>
    );
}
