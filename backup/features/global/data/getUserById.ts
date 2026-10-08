"use server"

import { type Account, type User } from '@prisma/client'

import { actionWrapper } from '@/features/global/utils'
import { prisma } from "@/utils/prisma"


export async function getUserById(id: number): Promise<{
    payload: User & { Account: Account[] } | null,
    hasError: boolean,
    message: string
}> {
    return actionWrapper(async () => {

        /* const prisma = new PrismaClient() */

        const user = await prisma.user.findUnique({
            where: {
                id: id
            },
            include: {
                Account: true
            }
        })

        if (!user) {
            throw new Error("Usuario no encontrado")
        }

        return {
            payload: user,
            hasError: false,
            message: "Usuario encontrado",
        }

    })
}

