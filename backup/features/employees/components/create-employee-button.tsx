"use client"

import { Plus, Search, Check, UserCheck, Loader, FileText } from "lucide-react"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { toast } from "sonner"

import { createEmployeeAction } from "@/features/employees/actions/create-employee.action"
import { getEmployeesByFilterAction } from "@/features/employees/actions/get-employees-by-filter.action"
import { ContractsSelector } from "@/features/employees/components/contracts-selector"
import { assignContractToEmployeeData } from "@/features/employees/data/assign-contract-to-employee.data"
import { type CreateEmployeeButtonProps, type UserWithEmployeeStatus, type Contract } from "@/features/employees/types"
import { ButtonWithPopup } from "@/features/global/components/button-with-popup"
import { InputField } from "@/features/global/components/form/input-field"
import { Button } from "@/features/shadcn/components/ui/button"

function CreateEmployeeButton({ storeId, userId }: CreateEmployeeButtonProps) {

    const [search, setSearch] = useState('')
    const [users, setUsers] = useState<UserWithEmployeeStatus[]>([])
    const [selectedUser, setSelectedUser] = useState<UserWithEmployeeStatus | null>(null)
    const [selectedContract, setSelectedContract] = useState<Contract | null>(null)
    const [isSearching, setIsSearching] = useState(false)
    const t = useTranslations("store.create-employee")

    const handleAddEmployee = async () => {
        if (!selectedUser) {
            return {
                hasError: true,
                message: t("messages.select-user-first"),
                payload: null
            }
        }

        // Check if user is already an employee
        if (selectedUser.isEmployee) {
            return {
                hasError: true,
                message: t("messages.user-already-employee"),
                payload: null
            }
        }

        try {
            const { payload: employee, hasError, message } = await createEmployeeAction(selectedUser.id, storeId)
            if (hasError) {
                return {
                    hasError: true,
                    message: message,
                    payload: null
                }
            }

            // Si hay un contrato seleccionado, asignarlo al empleado
            if (selectedContract && employee) {
                try {
                    const contractResult = await assignContractToEmployeeData(selectedContract.id, employee.id, userId)
                    if (contractResult.hasError) {
                        console.error("Error assigning contract:", contractResult.message)
                        // No fallamos la creación del empleado si falla la asignación del contrato
                        toast.warning("Empleado creado pero hubo un problema al asignar el contrato")
                    } else {
                        toast.success("Empleado creado y contrato asignado exitosamente")
                    }
                } catch (contractError) {
                    console.error("Error assigning contract:", contractError)
                    toast.warning("Empleado creado pero hubo un problema al asignar el contrato")
                }
            }

            // Reset form
            setSelectedUser(null)
            setSelectedContract(null)
            setUsers([])
            setSearch('')

            return {
                hasError: false,
                message: t("messages.success"),
                payload: employee
            }
        } catch (error) {
            return {
                hasError: true,
                message: t("messages.error"),
                payload: null
            }
        }
    }

    const handleSearch = async () => {
        if (!search.trim()) return

        setIsSearching(true)
        const searchToastId = toast.loading(t("messages.searching"), {
            description: t("messages.searching-description")
        })

        try {
            const { payload: users, hasError, message } = await getEmployeesByFilterAction(search, storeId, userId)
            if (hasError) {
                toast.error(message || t("messages.search-error"))
                return
            }
            setUsers(users || [])

            // Dismiss the searching toast first
            toast.dismiss(searchToastId)

            if (users && users.length === 0) {
                toast.info(t("messages.no-users-found"))
            }
        } catch (error) {
            console.error("Error searching users:", error)
            toast.error(t("messages.search-error"))
        } finally {
            setIsSearching(false)
        }
    }

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearch(e.target.value)
    }

    const handleSelectUser = (user: UserWithEmployeeStatus) => {
        // Only allow selection if user is not already an employee
        if (!user.isEmployee) {
            setSelectedUser(user)
            // Reset contract selection when user changes
            setSelectedContract(null)
        }
    }

    const handleContractSelect = (contract: Contract | null) => {
        setSelectedContract(contract)
    }

    /* const handleKeyDown = (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        if (e.key === 'Enter') {
            handleSearch()
        }
    } */

    return (
        <ButtonWithPopup
            text={(
                <>
                    <Plus />
                    <span className="hidden md:block">{t("button")}</span>
                </>
            )}
            title={t("title")}
            description={t("description")}
            action={handleAddEmployee}
            messages={{
                success: t("messages.success"),
                error: t("messages.error"),
                loading: t("messages.loading")
            }}
            formDisabled={!selectedUser}
        >
            <div className="flex gap-2 items-end">
                <InputField name="user_search" label={t("search-user")} type="text" onChange={handleChange} placeholder={t("search-user-placeholder")} />
                <Button onClick={handleSearch} type="button" disabled={isSearching}>
                    {isSearching ? <Loader className="w-4 h-4 animate-spin" /> : <Search />}
                    {t("search-button")}
                </Button>
            </div>

            {selectedUser && (
                <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-md">
                    <div className="flex items-center gap-2">
                        <Check className="text-green-600 size-4" />
                        <span className="text-sm font-medium text-green-800">{t("user-selected")}</span>
                    </div>
                    <div className="mt-1 text-sm text-green-700">
                        {selectedUser.first_name} {selectedUser.last_name} ({selectedUser.email})
                    </div>
                </div>
            )}

            {users.length > 0 && (
                <div className="mt-4">
                    <h4 className="text-sm font-medium mb-2">{t("users-found")}</h4>
                    <div className="space-y-2">
                        {users.map((user) => (
                            <div
                                key={user.id}
                                className={`p-2 border rounded-md transition-colors ${user.isEmployee
                                    ? 'bg-gray-50 border-gray-200 cursor-not-allowed opacity-60'
                                    : 'cursor-pointer hover:bg-gray-50'
                                    }`}
                                onClick={() => handleSelectUser(user)}
                            >
                                <div className="flex items-center justify-between">
                                    <div>
                                        <div className="font-medium">{user.first_name} {user.last_name}</div>
                                        <div className="text-sm text-muted-foreground">{user.email}</div>
                                    </div>
                                    {user.isEmployee && (
                                        <div className="flex items-center gap-1 text-xs text-gray-500">
                                            <UserCheck className="size-3" />
                                            <span>{t("already-employee")}</span>
                                        </div>
                                    )}
                                </div>
                                {user.isEmployee && user.employeeData && (
                                    <div className="mt-1 text-xs text-gray-500">
                                        {t("role-label")} {user.employeeData.role} • {t("hired-label")} {new Date(user.employeeData.hired_at).toLocaleDateString()}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {users.length === 0 && search.trim() && !selectedUser && (
                <div className="mt-4">
                    <p className="text-sm text-muted-foreground">{t("messages.no-users-found")}</p>
                </div>
            )}

            {/* Sección de selección de contratos - solo se muestra cuando hay un usuario seleccionado */}
            {selectedUser && (
                <div className="mt-6 border-t pt-4">
                    <div className="flex items-center gap-2 mb-3">
                        <FileText className="w-4 h-4" />
                        <h3 className="text-sm font-medium">Asignar Contrato (Opcional)</h3>
                    </div>

                    {selectedContract && (
                        <div className="mb-3 p-2 bg-blue-50 border border-blue-200 rounded-md">
                            <div className="flex items-center gap-2">
                                <Check className="text-blue-600 size-4" />
                                <span className="text-sm font-medium text-blue-800">Contrato seleccionado</span>
                            </div>
                            <div className="mt-1 text-sm text-blue-700">
                                {selectedContract.title}
                            </div>
                        </div>
                    )}

                    <ContractsSelector
                        storeId={storeId}
                        selectedContractId={selectedContract?.id || null}
                        onContractSelect={handleContractSelect}
                        employeeId={selectedUser?.employeeData?.id}
                    />
                </div>
            )}
        </ButtonWithPopup>
    )
} 

export { CreateEmployeeButton }