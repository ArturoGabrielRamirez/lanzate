
import { Text } from "@/features/global/components/typography/text/text"
import {
    booleanControl,
    selectControl,
    textControl,
} from "@/stories/_shared/storybook-controls"

import type { Meta, StoryObj } from "@storybook/nextjs-vite"

const meta = {
    title: "Core/Components/Typography/Text",
    component: Text,
    parameters: {
        layout: "centered",
    },
    tags: ["autodocs"],
    argTypes: {
        children: textControl,
        size: selectControl(["lg", "base", "sm", "xs", "2xs"] as const),
        weight: selectControl(["light", "normal", "medium", "semibold", "bold"] as const),
        align: selectControl(["left", "center", "right", "justify"] as const),
        asChild: booleanControl,
        className: textControl,
    },
} satisfies Meta<typeof Text>

export default meta
type Story = StoryObj<typeof meta>

export const Large: Story = {
    args: {
        size: "lg",
        children: "Body text large",
    },
}

export const Base: Story = {
    args: {
        size: "base",
        children: "Body text base",
    },
}

export const Small: Story = {
    args: {
        size: "sm",
        children: "Body text small",
    },
}

export const ExtraSmall: Story = {
    args: {
        size: "xs",
        children: "Body text extra small (muted)",
    },
}

export const Playground: Story = {
    parameters: {
        controls: {
            include: ["children", "size", "weight", "align", "asChild", "className"],
        },
    },
    args: {
        children: "Playground body text",
        size: "base",
        weight: "normal",
        align: "left",
        asChild: false,
        className: "max-w-[680px]",
    },
    render: (args) => <Text {...args} />,
}
