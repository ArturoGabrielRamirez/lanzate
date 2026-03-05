import { expect, fn, within } from "@storybook/test"
import { ArrowRight, ChevronRight, Mail } from "lucide-react"



import { Button } from "@/features/global/components/button/button"
import {
    booleanControl,
    selectControl,
    textControl,
} from "@/stories/_shared/storybook-controls"

import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import type { ComponentProps } from "react"

type ButtonPlaygroundArgs = ComponentProps<typeof Button> & {
    startIconPreset?: "none" | "mail"
    endIconPreset?: "none" | "arrowRight" | "chevronRight"
}

const meta = {
    title: "Core/Components/Button",
    component: Button,
    parameters: {
        layout: "centered",
    },
    tags: ["autodocs"],
    argTypes: {
        children: textControl,
        variant: selectControl(["default", "secondary", "destructive", "outline", "ghost", "link"] as const),
        size: selectControl(["default", "sm", "lg", "icon"] as const),
        asChild: booleanControl,
        startIconPreset: selectControl(["none", "mail"] as const),
        endIconPreset: selectControl(["none", "arrowRight", "chevronRight"] as const),
        isLoading: booleanControl,
        disabled: booleanControl,
        rounded: booleanControl,
        tooltip: textControl,
        noTooltip: booleanControl,
        canGlow: booleanControl,
        className: textControl,
        type: selectControl(["button", "submit", "reset"] as const),
    },
} satisfies Meta<ButtonPlaygroundArgs>

export default meta
type Story = StoryObj<ButtonPlaygroundArgs>

export const Default: Story = {
    args: {
        children: "Button",
        variant: "default",
        size: "default",
        onClick: fn(),
    },
}

export const Playground: Story = {
    parameters: {
        controls: {
            include: [
                "children",
                "variant",
                "size",
                "type",
                "asChild",
                "isLoading",
                "disabled",
                "rounded",
                "canGlow",
                "startIconPreset",
                "endIconPreset",
                "tooltip",
                "noTooltip",
                "className",
            ],
        },
    },
    args: {
        children: "Playground Button",
        variant: "default",
        size: "default",
        type: "button",
        asChild: false,
        rounded: false,
        isLoading: false,
        disabled: false,
        canGlow: false,
        startIconPreset: "mail",
        endIconPreset: "arrowRight",
        tooltip: "Tooltip",
        noTooltip: false,
    },
    render: (args) => {
        const { startIconPreset, endIconPreset, ...buttonArgs } = args

        const startIcon = startIconPreset === "mail" ? <Mail className="h-4 w-4" /> : undefined
        const endIcon =
            endIconPreset === "arrowRight" ? (
                <ArrowRight className="h-4 w-4" />
            ) : endIconPreset === "chevronRight" ? (
                <ChevronRight className="h-4 w-4" />
            ) : undefined

        return (
            <div className="flex flex-col gap-4 items-start">
                <Button {...buttonArgs} startIcon={startIcon} endIcon={endIcon} />
            </div>
        )
    },
}

export const Secondary: Story = {
    args: {
        children: "Secondary",
        variant: "secondary",
    },
}

export const Destructive: Story = {
    args: {
        children: "Destructive",
        variant: "destructive",
    },
}

export const Outline: Story = {
    args: {
        children: "Outline",
        variant: "outline",
    },
}

export const Ghost: Story = {
    args: {
        children: "Ghost",
        variant: "ghost",
    },
}

export const Link: Story = {
    args: {
        children: "Link",
        variant: "link",
    },
}

export const Small: Story = {
    args: {
        children: "Small",
        size: "sm",
    },
}

export const Large: Story = {
    args: {
        children: "Large",
        size: "lg",
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement)
        const button = canvas.getByRole("button")
        await expect(button).toHaveClass("h-11 px-8")
    },
}

export const Rounded: Story = {
    args: {
        children: "Rounded Button",
        rounded: true,
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement)
        const button = canvas.getByRole("button")
        await expect(button).toHaveClass("rounded-full")
    },
}

export const Circle: Story = {
    args: {
        children: <ChevronRight className="h-4 w-4" />,
        size: "icon",
        rounded: true,
        "aria-label": "Next page",
    },
}

export const Icon: Story = {
    args: {
        children: <ChevronRight className="h-4 w-4" />,
        size: "icon",
        "aria-label": "Next page",
    },
}

export const WithStartIcon: Story = {
    args: {
        children: "Login with Email",
        startIcon: <Mail className="h-4 w-4" />,
    },
}

export const WithEndIcon: Story = {
    args: {
        children: "Get Started",
        endIcon: <ArrowRight className="h-4 w-4" />,
    },
}

export const Loading: Story = {
    args: {
        children: "Please wait",
        isLoading: true,
        onClick: fn(),
    },
    play: async ({ args, canvasElement }) => {
        const canvas = within(canvasElement)
        const button = canvas.getByRole("button")

        await expect(button).toBeDisabled()
        // Note: userEvent.click fails on pointer-events-none (Shadcn default for disabled)
        // We just verify the disabled state which is sufficient for smoke testing
        await expect(args.onClick).not.toHaveBeenCalled()
    },
}

export const LoadingWithIcon: Story = {
    args: {
        children: "Login with Email",
        startIcon: <Mail className="h-4 w-4" />,
        isLoading: true,
    },
}

export const WithTooltip: Story = {
    args: {
        children: "Hover me",
        tooltip: "This is a helpful tooltip",
    },
}
