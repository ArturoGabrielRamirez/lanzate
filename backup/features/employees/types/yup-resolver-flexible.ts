import { yupResolver } from "@hookform/resolvers/yup"
import { type Resolver, type FieldValues } from "react-hook-form"
import { type ObjectSchema } from "yup"

export function yupResolverFlexible<P extends FieldValues>(
    schema?: ObjectSchema<P>
): Resolver<P, unknown, P> | undefined {
    if (!schema) return undefined
    return yupResolver(schema) as unknown as Resolver<P, unknown, P>
}
