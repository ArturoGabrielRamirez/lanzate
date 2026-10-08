
import { Title } from "@/features/global/components/typography/title/title"
import {
    booleanControl,
    selectControl,
    textControl,
} from "@/stories/_shared/storybook-controls"

import type { Meta, StoryObj } from "@storybook/nextjs-vite"

const meta = {
    title: "Core/Components/Typography/Title",
    component: Title,
    parameters: {
        layout: "centered",
    },
    tags: ["autodocs"],
    argTypes: {
        children: textControl,
        size: selectControl(["lg", "md", "sm"] as const),
        weight: selectControl(["light", "normal", "medium", "semibold", "bold"] as const),
        align: selectControl(["left", "center", "right", "justify"] as const),
        asChild: booleanControl,
        className: textControl,
    },
} satisfies Meta<typeof Title>

export default meta
type Story = StoryObj<typeof meta>

export const Large: Story = {
    args: {
        size: "lg",
        children: "Section Title Large",
    },
}

export const Medium: Story = {
    args: {
        size: "md",
        children: "Section Title Medium",
    },
}

export const Small: Story = {
    args: {
        size: "sm",
        children: "Section Title Small",
    },
}

export const Playground: Story = {
    parameters: {
        controls: {
            include: ["children", "size", "weight", "align", "asChild", "className"],
        },
    },
    args: {
        children: "Playground title",
        size: "md",
        weight: "semibold",
        align: "left",
        asChild: false,
        className: "max-w-[760px]",
    },
    render: (args) => <Title {...args} />,
}
