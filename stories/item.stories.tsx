import {
    AlertCircle,
    BarChart2,
    Box,
    ChevronRight,
    Clock,
    Package,
    ShoppingCart,
    Star,
    TrendingUp,
    Users,
    Zap,
} from "lucide-react"



import { Badge } from "@/features/global/components/badge/badge"
import { Button } from "@/features/global/components/button/button"
import { Item } from "@/features/global/components/item/item"
import {
    booleanControl,
    selectControl,
    textControl,
} from "@/stories/_shared/storybook-controls"

import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import type { ComponentProps } from "react"

type ItemPlaygroundArgs = ComponentProps<typeof Item> & {
    iconPreset?: "barChart" | "users" | "package" | "zap" | "none"
    suffixPreset?: "none" | "chevron" | "badge" | "button"
}

const meta = {
    title: "Core/Components/Item",
    component: Item,
    parameters: { layout: "centered" },
    tags: ["autodocs"],
    argTypes: {
        label: textControl,
        description: textControl,
        iconPreset: selectControl(["barChart", "users", "package", "zap", "none"] as const),
        suffixPreset: selectControl(["none", "chevron", "badge", "button"] as const),
        variant: selectControl(["default", "muted", "secondary", "outline", "ghost", "destructive", "primary", "glow"] as const),
        hover: selectControl(["none", "default", "muted", "primary"] as const),
        layout: selectControl(["horizontal", "vertical"] as const),
        size: selectControl(["sm", "md", "lg"] as const),
        iconVariant: selectControl(["default", "primary", "secondary", "muted", "destructive", "outline", "ghost"] as const),
        padding: selectControl(["none", "sm", "md", "lg"] as const),
        rounded: selectControl(["sm", "md", "lg", "xl"] as const),
        interactive: booleanControl,
        animate: booleanControl,
        selected: booleanControl,
        showStatusDot: booleanControl,
        statusDotColor: selectControl(["success", "error", "warning", "info"] as const),
        className: textControl,
        icon: { table: { disable: true } },
        suffix: { table: { disable: true } },
        children: { table: { disable: true } },
    },
} satisfies Meta<ItemPlaygroundArgs>

export default meta
type Story = StoryObj<ItemPlaygroundArgs>

export const Default: Story = {
    args: {
        icon: <BarChart2 className="h-4 w-4" />,
        label: "Total Revenue",
        description: "Up 12% from last month",
        iconVariant: "primary",
        variant: "default",
        size: "md",
        layout: "horizontal",
    },
}

export const AllSurfaces: Story = {
    render: () => (
        <div className="grid grid-cols-2 gap-3 w-[500px]">
            {(["default", "muted", "secondary", "outline", "ghost", "destructive", "primary", "glow"] as const).map(
                (v) => (
                    <Item
                        key={v}
                        variant={v}
                        icon={<BarChart2 className="h-4 w-4" />}
                        label={v}
                        description="Surface variant"
                        iconVariant="primary"
                        size="sm"
                    />
                )
            )}
        </div>
    ),
}

export const AllIconVariants: Story = {
    render: () => (
        <div className="flex flex-col gap-2 w-72">
            {(["default", "primary", "secondary", "muted", "destructive", "outline", "ghost"] as const).map(
                (iv) => (
                    <Item
                        key={iv}
                        variant="outline"
                        icon={<Zap className="h-4 w-4" />}
                        label={`iconVariant="${iv}"`}
                        description="Icon container color"
                        iconVariant={iv}
                        size="sm"
                    />
                )
            )}
        </div>
    ),
}

export const HorizontalLayouts: Story = {
    render: () => (
        <div className="flex flex-col gap-3 w-80">
            {(["sm", "md", "lg"] as const).map((s) => (
                <Item
                    key={s}
                    size={s}
                    variant="default"
                    layout="horizontal"
                    icon={<Users className="h-4 w-4" />}
                    label="Team members"
                    description="8 active users"
                    iconVariant="secondary"
                />
            ))}
        </div>
    ),
}

export const VerticalLayouts: Story = {
    render: () => (
        <div className="flex items-start gap-4">
            {(["sm", "md", "lg"] as const).map((s) => (
                <Item
                    key={s}
                    size={s}
                    variant="default"
                    layout="vertical"
                    icon={<Star className="h-4 w-4" />}
                    label="4.9"
                    description="Rating"
                    iconVariant="primary"
                    className="w-24"
                />
            ))}
        </div>
    ),
}

export const WithSuffix: Story = {
    render: () => (
        <div className="flex flex-col gap-3 w-80">
            <Item
                variant="default"
                icon={<Users className="h-4 w-4" />}
                label="Team Members"
                description="Last updated 2h ago"
                iconVariant="secondary"
                suffix={<Badge variant="secondary" size="sm">+3</Badge>}
            />
            <Item
                variant="default"
                icon={<TrendingUp className="h-4 w-4" />}
                label="Conversion Rate"
                description="vs last month"
                iconVariant="primary"
                suffix={<span className="text-sm font-semibold text-green-600">+12%</span>}
            />
            <Item
                variant="outline"
                icon={<ShoppingCart className="h-4 w-4" />}
                label="Pending Orders"
                description="Requires review"
                iconVariant="destructive"
                suffix={
                    <Button size="xs" variant="ghost">
                        <ChevronRight className="h-3 w-3" />
                    </Button>
                }
            />
        </div>
    ),
}

export const StatGrid: Story = {
    render: () => (
        <div className="grid grid-cols-3 gap-3 w-[400px]">
            {[
                { label: "1,240", desc: "Orders", icon: <ShoppingCart className="h-4 w-4" />, iv: "primary" as const },
                { label: "843", desc: "Users", icon: <Users className="h-4 w-4" />, iv: "secondary" as const },
                { label: "4.9", desc: "Rating", icon: <Star className="h-4 w-4" />, iv: "default" as const },
                { label: "$14.2k", desc: "Revenue", icon: <TrendingUp className="h-4 w-4" />, iv: "primary" as const },
                { label: "96%", desc: "Uptime", icon: <Zap className="h-4 w-4" />, iv: "muted" as const },
                { label: "240", desc: "Products", icon: <Package className="h-4 w-4" />, iv: "outline" as const },
            ].map((stat) => (
                <Item
                    key={stat.desc}
                    layout="vertical"
                    variant="default"
                    size="md"
                    icon={stat.icon}
                    label={stat.label}
                    description={stat.desc}
                    iconVariant={stat.iv}
                    rounded="xl"
                />
            ))}
        </div>
    ),
}

export const EmptyState: Story = {
    args: {
        variant: "outline",
        rounded: "xl",
        padding: "lg",
        className: "w-64",
    },
}

export const WithStatusDot: Story = {
    render: () => (
        <div className="flex flex-col gap-3 w-72">
            {(["success", "error", "warning", "info"] as const).map((color) => (
                <Item
                    key={color}
                    variant="default"
                    icon={<Users className="h-4 w-4" />}
                    label="Live connection"
                    description={`Status: ${color}`}
                    iconVariant="default"
                    showStatusDot
                    statusDotColor={color}
                    size="sm"
                />
            ))}
        </div>
    ),
}

export const Interactive: Story = {
    render: () => (
        <div className="flex flex-col gap-2 w-72">
            {[
                { label: "View analytics", desc: "Open dashboard", icon: <BarChart2 className="h-4 w-4" /> },
                { label: "Manage team", desc: "8 members", icon: <Users className="h-4 w-4" /> },
                { label: "Order history", desc: "Last 30 days", icon: <Clock className="h-4 w-4" /> },
            ].map((item) => (
                <Item
                    key={item.label}
                    asChild
                    variant="ghost"
                    hover="default"
                    interactive
                    icon={item.icon}
                    label={item.label}
                    description={item.desc}
                    iconVariant="primary"
                    size="sm"
                    padding="sm"
                    rounded="md"
                >
                    <a href="#" onClick={(e) => e.preventDefault()} />
                </Item>
            ))}
        </div>
    ),
}

export const Animated: Story = {
    render: () => (
        <div className="flex flex-col gap-2 w-72">
            {[
                { label: "Revenue", desc: "$14,820", icon: <TrendingUp className="h-4 w-4" /> },
                { label: "Orders", desc: "1,240 this month", icon: <ShoppingCart className="h-4 w-4" /> },
                { label: "Customers", desc: "843 active", icon: <Users className="h-4 w-4" /> },
                { label: "Products", desc: "240 listed", icon: <Box className="h-4 w-4" /> },
                { label: "Alerts", desc: "2 need attention", icon: <AlertCircle className="h-4 w-4" /> },
            ].map((item, i) => (
                <Item
                    key={item.label}
                    variant="default"
                    icon={item.icon}
                    label={item.label}
                    description={item.desc}
                    iconVariant="primary"
                    animate
                    style={{ animationDelay: `${i * 80}ms` } as React.CSSProperties}
                />
            ))}
        </div>
    ),
}

export const Playground: Story = {
    parameters: {
        controls: {
            include: [
                "label",
                "description",
                "iconPreset",
                "suffixPreset",
                "variant",
                "hover",
                "layout",
                "size",
                "iconVariant",
                "padding",
                "rounded",
                "interactive",
                "animate",
                "selected",
                "showStatusDot",
                "statusDotColor",
                "className",
            ],
        },
    },
    args: {
        iconPreset: "barChart",
        suffixPreset: "chevron",
        label: "Metric label",
        description: "Supporting description",
        iconVariant: "primary",
        variant: "default",
        layout: "horizontal",
        size: "md",
        padding: "md",
        rounded: "lg",
        hover: "none",
        interactive: false,
        animate: false,
        selected: false,
        showStatusDot: false,
        statusDotColor: "success",
        className: "w-80",
    },
    render: (args) => {
        const { iconPreset, suffixPreset, ...itemArgs } = args

        const icon =
            iconPreset === "barChart" ? (
                <BarChart2 className="h-4 w-4" />
            ) : iconPreset === "users" ? (
                <Users className="h-4 w-4" />
            ) : iconPreset === "package" ? (
                <Package className="h-4 w-4" />
            ) : iconPreset === "zap" ? (
                <Zap className="h-4 w-4" />
            ) : undefined

        const suffix =
            suffixPreset === "chevron" ? (
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
            ) : suffixPreset === "badge" ? (
                <Badge variant="secondary" size="sm">New</Badge>
            ) : suffixPreset === "button" ? (
                <Button size="icon-sm" variant="ghost" aria-label="Action">
                    <ChevronRight className="h-4 w-4" />
                </Button>
            ) : undefined

        return <Item {...itemArgs} icon={icon} suffix={suffix} />
    },
}
