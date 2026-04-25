"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import { PRODUCT_STATUS_MESSAGES } from "@/features/products/constants";
import type { ProductStatusSelectProps } from "@/features/products/types/components";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/features/shadcn/components/ui/dropdown-menu";
import { cn } from "@/features/shadcn/utils/cn";

export function ProductStatusSelect({ value, onChange, className = "" }: ProductStatusSelectProps) {
  const t = useTranslations();
  const statusOptions = [
    { value: "", label: t("products.filters.statusAll") },
    { value: "ACTIVE", label: t(PRODUCT_STATUS_MESSAGES.ACTIVE) },
    { value: "DRAFT", label: t(PRODUCT_STATUS_MESSAGES.DRAFT) },
    { value: "ARCHIVED", label: t(PRODUCT_STATUS_MESSAGES.ARCHIVED) },
  ];
  const currentOption = statusOptions.find((option) => option.value === value) || statusOptions[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className={cn("justify-between w-full md:w-44", className)}>
          <span className="truncate">{currentOption.label}</span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {statusOptions.map((option) => (
          <DropdownMenuItem
            key={option.value}
            onClick={() => onChange(option.value)}
            className={value === option.value ? "bg-accent text-accent-foreground" : ""}
          >
            {option.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
