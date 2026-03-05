import { Avatar } from "@/features/global/components/avatar/avatar"
import {
    objectControl,
    selectControl,
    textControl,
} from "@/stories/_shared/storybook-controls"

import type { Meta, StoryObj } from "@storybook/nextjs-vite"

const meta = {
    title: "Core/Components/Avatar",
    component: Avatar,
    parameters: {
        layout: "centered",
    },
    tags: ["autodocs"],
    argTypes: {
        src: textControl,
        alt: textControl,
        fallback: textControl,
        size: selectControl(["sm", "md", "lg", "xl"] as const),
        shape: selectControl(["circle", "square"] as const),
        status: selectControl(["none", "success", "error", "custom"] as const),
        statusColor: { control: { type: "color" } },
        tooltip: textControl,
        badge: objectControl,
        className: textControl,
        children: { table: { disable: true } },
    },
} satisfies Meta<typeof Avatar>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
    args: {
        src: "https://github.com/shadcn.png",
        alt: "User",
        size: "md",
        shape: "circle",
    },
}

export const Sizes: Story = {
    render: () => (
        <div className="flex items-end gap-4">
            <Avatar size="sm" src="https://github.com/shadcn.png" alt="Small" />
            <Avatar size="md" src="https://github.com/shadcn.png" alt="Medium" />
            <Avatar size="lg" src="https://github.com/shadcn.png" alt="Large" />
            <Avatar size="xl" src="https://github.com/shadcn.png" alt="Extra Large" />
        </div>
    ),
}

export const Shapes: Story = {
    render: () => (
        <div className="flex gap-4">
            <Avatar shape="circle" src="https://github.com/shadcn.png" alt="Circle" />
            <Avatar shape="square" src="https://github.com/shadcn.png" alt="Square" />
        </div>
    ),
}

export const Statuses: Story = {
    args: {
        shape: "square"
    },

    render: () => (
        <div className="flex gap-4">
            <Avatar status="success" src="https://github.com/shadcn.png" alt="Success" shape="square" />
            <Avatar status="success" src="https://github.com/shadcn.png" alt="Success" />
            <Avatar status="error" src="https://github.com/shadcn.png" alt="Error" />
            <Avatar status="custom" statusColor="#eab308" src="https://github.com/shadcn.png" alt="Custom" />
        </div>
    )
}

export const WithBadge: Story = {
    args: {
        src: "https://github.com/shadcn.png",
        alt: "User",
        badge: {
            text: "1",
            variant: "destructive",
            size: "sm",
            shape: "circle",
        },
    },
}

export const WithTooltip: Story = {
    args: {
        src: "https://github.com/shadcn.png",
        alt: "User",
        tooltip: "User Profile",
    },
}

export const Fallback: Story = {
    args: {
        src: "invalid-url",
        alt: "JD",
        fallback: "JD",
    },
}

export const Playground: Story = {
    parameters: {
        controls: {
            include: [
                "src",
                "alt",
                "fallback",
                "size",
                "shape",
                "status",
                "statusColor",
                "tooltip",
                "badge",
                "className",
            ],
        },
    },
    args: {
        src: "https://github.com/shadcn.png",
        alt: "User",
        fallback: "JD",
        size: "md",
        shape: "circle",
        status: "none",
        statusColor: "#eab308",
        tooltip: "User Profile",
        badge: {
            text: "1",
            variant: "destructive",
            size: "sm",
            shape: "circle",
        },
    },
    render: (args) => <Avatar {...args} />,
}
