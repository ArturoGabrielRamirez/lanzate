"use client";

import { PencilIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { ProfileEditForm } from "@/features/auth/components/ProfileEditForm";
import { Button } from "@/features/global/components/button/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/features/global/components/dialog/dialog";

interface EditProfileDialogProps {
  email: string;
}

export function EditProfileDialog({ email }: EditProfileDialogProps) {
  const t = useTranslations("auth.profile.editDialog");
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog
      open={isOpen}
      onOpenChange={setIsOpen}
      responsive="drawer-mobile"
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2 self-end">
          <PencilIcon className="h-4 w-4" />
          {t("trigger")}
        </Button>
      </DialogTrigger>
      <DialogContent size="sm" className="p-4">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
        </DialogHeader>
        <ProfileEditForm email={email} onSuccess={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
