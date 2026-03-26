"use client";

import { Check, Copy } from "lucide-react";

import { Button } from "@/features/global/components/button/button";
import { useCopyToClipboard } from "@/features/global/hooks/use-copy-to-clipboard";
import type { CopyButtonProps } from "@/features/global/types/copy-button.types";

export function CopyButton({
    value,
    size = "icon-sm",
    variant = "ghost",
    copiedVariant,
    onCopy,
    ...rest
}: CopyButtonProps) {
    const { copy, copied } = useCopyToClipboard();

    if (!value) return null;

    const handleClick = async () => {
        const success = await copy(value);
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
