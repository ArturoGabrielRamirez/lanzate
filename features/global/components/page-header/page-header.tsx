import { Avatar } from "@/features/global/components/avatar/avatar";
import { Breadcrumbs } from "@/features/global/components/breadcrumbs";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import type { PageHeaderProps } from "@/features/global/types/page-header.types";
import { cn } from "@/features/shadcn/utils/cn";

export function PageHeader({
  title,
  breadcrumbs,
  actions,
  titleSize,
  titleClassName,
  subtitle,
  icon,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "mb-2 lg:mb-3.5 flex flex-col lg:flex-row gap-0 lg:items-center justify-between lg:gap-4",
        className,
      )}
    >
      {icon ? (
        <div className="flex shrink-0 items-center gap-3">
          <Avatar
            variant="primary"
            shape="square"
            size="sm"
            className="border border-primary/30"
          >
            {icon}
          </Avatar>
          <div className="min-w-0">
            <Title
              size={titleSize || "md"}
              className={cn(
                "truncate max-w-full lg:max-w-md leading-none",
                titleClassName,
              )}
            >
              {title}
            </Title>
            {subtitle && <Text size="2xs">{subtitle}</Text>}
          </div>
        </div>
      ) : (
        <Title
          size={titleSize || "md"}
          className={cn(
            "shrink-0 truncate max-w-full lg:max-w-md",
            titleClassName,
          )}
        >
          {title}
        </Title>
      )}
      <div className="flex shrink min-w-0 items-center gap-4 overflow-hidden">
        <Breadcrumbs items={breadcrumbs} />
        {actions && (
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        )}
      </div>
    </header>
  );
}
