"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import type { SaleEventStatusSelectProps } from "@/features/sale-events/types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/features/shadcn/components/ui/dropdown-menu";
import { cn } from "@/features/shadcn/utils/cn";

export function SaleEventStatusSelect({ value, onChange, className = "" }: SaleEventStatusSelectProps) {
  const t = useTranslations("store.saleEvents.filters");
  const statusOptions = [
    { value: "", label: t("statusAll") },
    { value: "ACTIVE", label: t("statusActive") },
    { value: "PAUSED", label: t("statusPaused") },
    { value: "ARCHIVED", label: t("statusArchived") },
  ];
  const currentOption = statusOptions.find((option) => option.value === value) || statusOptions[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="lg" className={cn("justify-between w-full md:w-44", className)}>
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
