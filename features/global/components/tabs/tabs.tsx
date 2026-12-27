"use client"


import { TABS_LIST_CLASSNAME, TABS_TRIGGER_CLASSNAME } from "@/features/global/constants/tabs.constants"
import {
    Tabs as BaseTabs,
    TabsContent as BaseTabsContent,
    TabsList as BaseTabsList,
    TabsTrigger as BaseTabsTrigger,
} from "@/features/shadcn/components/ui/tabs"
import { cn } from "@/features/shadcn/utils/cn"

import type { ComponentProps } from "react"

/**
 * Tabs of a screen (content that changes under a row of tabs, in the page or in the URL). Same API
 * as the base ones; the list and the triggers come with the app's look, so a screen passes no
 * classes. For links between routes use `SectionTopNav`, and for two or three options on a filter
 * row use `ToggleGroup`.
 */
function Tabs(props: ComponentProps<typeof BaseTabs>) {
    return <BaseTabs {...props} />
}

function TabsList({ className, ...props }: ComponentProps<typeof BaseTabsList>) {
    return <BaseTabsList className={cn(TABS_LIST_CLASSNAME, className)} {...props} />
}

function TabsTrigger({ className, ...props }: ComponentProps<typeof BaseTabsTrigger>) {
    return <BaseTabsTrigger className={cn(TABS_TRIGGER_CLASSNAME, className)} {...props} />
}

function TabsContent(props: ComponentProps<typeof BaseTabsContent>) {
    return <BaseTabsContent {...props} />
}

export { Tabs, TabsContent, TabsList, TabsTrigger }
