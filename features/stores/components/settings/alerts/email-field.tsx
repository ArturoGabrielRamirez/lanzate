'use client';

import { Text } from '@/features/global/components/typography/text/text';
import { Input } from '@/features/shadcn/components/ui/input';
import type { EmailFieldProps } from '@/features/stores/types/components';

export function EmailField({ label, placeholder, value, onChange, disabled }: EmailFieldProps) {
    return (
        <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
                <Text size="sm" className="font-medium">{label}</Text>
            </div>
            <Input
                type="email"
                className="w-52"
                placeholder={placeholder}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                disabled={disabled}
            />
        </div>
    );
}
