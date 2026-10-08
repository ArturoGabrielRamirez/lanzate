import { type InferType } from "yup"

import { type signUpSchema } from "@/features/auth/schemas"

export type SignupFormPayload = InferType<typeof signUpSchema>