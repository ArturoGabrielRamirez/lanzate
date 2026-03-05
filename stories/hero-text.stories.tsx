
import { HeroText } from "@/features/global/components/typography/hero-text/hero-text"
import {
    booleanControl,
    selectControl,
    textControl,
} from "@/stories/_shared/storybook-controls"

import type { Meta, StoryObj } from "@storybook/nextjs-vite"

const meta = {
    title: "Core/Components/Typography/HeroText",
    component: HeroText,
    parameters: {
        layout: "centered",
    },
    tags: ["autodocs"],
    argTypes: {
        children: textControl,
        size: selectControl(["lg", "base"] as const),
        weight: selectControl(["light", "normal", "medium", "semibold", "bold"] as const),
        align: selectControl(["left", "center", "right", "justify"] as const),
        asChild: booleanControl,
        className: textControl,
    },
} satisfies Meta<typeof HeroText>

export default meta
type Story = StoryObj<typeof meta>

export const Large: Story = {
    args: {
        size: "lg",
        children: "Hero Large Title",
    },
}

export const Base: Story = {
    args: {
        size: "base",
        children: "Hero Base Title",
    },
}

export const Playground: Story = {
    parameters: {
        controls: {
            include: ["children", "size", "weight", "align", "asChild", "className"],
        },
    },
    args: {
        children: "Playground hero title",
        size: "lg",
        weight: "bold",
        align: "left",
        asChild: false,
        className: "max-w-[760px]",
    },
    render: (args) => <HeroText {...args} />,
}
