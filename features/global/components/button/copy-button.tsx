"use client";

import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/features/global/components/button/button";
import { useCopyToClipboard } from "@/features/global/hooks/use-copy-to-clipboard";
import type { CopyButtonProps } from "@/features/global/types/copy-button.types";

export function CopyButton({
    value,
    size = "icon-sm",
    variant = "ghost",
    copiedVariant,
    onCopy,
    toastMessage,
    ...rest
}: CopyButtonProps) {
    const t = useTranslations("global.copyButton");
    const { copy, copied } = useCopyToClipboard();

    if (!value) return null;

    const handleClick = async () => {
        const success = await copy(value);
        if (success) toast.success(toastMessage ?? t("copied"));
        onCopy?.(success);
    };

    return (
        <Button
            size={size}
            variant={copied && copiedVariant ? copiedVariant : variant}
            onClick={handleClick}
            {...rest}
        >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        </Button>
    );
}
