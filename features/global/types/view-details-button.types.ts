import type { ButtonProps } from "@/features/global/types/button.types";
import type { Link } from "@/i18n/navigation";

import type { ComponentProps, MouseEventHandler } from "react";


export interface ViewDetailsButtonProps
  extends Omit<ButtonProps, "asChild" | "children" | "startIcon" | "endIcon" | "onClick"> {
  /** Page of the record, without the locale prefix (the link adds it). */
  href: ComponentProps<typeof Link>["href"];
  /** Text of the tooltip and the aria-label; defaults to the translated "Ver detalle". */
  label?: string;
  /** Receives the click event so rows can `stopPropagation` before the link navigates. */
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}
