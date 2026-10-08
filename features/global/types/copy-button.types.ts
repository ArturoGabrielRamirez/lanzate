import type { ButtonProps } from "@/features/global/types/button.types";

export interface CopyButtonProps
    extends Omit<ButtonProps, "onClick" | "startIcon" | "endIcon" | "children" | "value" | "onCopy"> {
    value: string | null | undefined;
    copiedVariant?: ButtonProps["variant"];
    onCopy?: (success: boolean) => void;
    toastMessage?: string;
}
