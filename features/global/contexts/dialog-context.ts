import { createContext } from "react"

import { type DialogContextValue } from "@/features/global/types/dialog.types"


export const DialogContext = createContext<DialogContextValue>({
    responsive: "default",
    isMobile: false,
    inDialog: false,
    close: () => {},
})
