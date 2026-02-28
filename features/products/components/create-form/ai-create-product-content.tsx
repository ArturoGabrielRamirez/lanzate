"use client";

import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import { useCallback, useState } from "react";

import { Button } from "@/features/global/components/button/button";
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { aiCreateProductAction } from "@/features/products/actions/ai-create-product.action";
import { MAX_DESCRIPTION_LENGTH, MIN_DESCRIPTION_LENGTH } from "@/features/products/constants/ai-create-product";
import type { AiCreateProductContentProps, AiCreateProductPhase } from "@/features/products/types/ai-create-product.types";
import { Textarea } from "@/features/shadcn/components/ui/textarea";

export function AiCreateProductContent({ onComplete, onGoBack, onCancel }: AiCreateProductContentProps) {
  const [phase, setPhase] = useState<AiCreateProductPhase>("input");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = useCallback(async () => {
    if (description.trim().length < MIN_DESCRIPTION_LENGTH) return;

    setError(null);
    setPhase("processing");

    const formData = new FormData();
    formData.append("description", description.trim());

    const response = await aiCreateProductAction(formData);

    if (response.hasError || !response.payload) {
      setError(response.message ?? "No pudimos generar los datos. Intentá con una descripción más detallada.");
      setPhase("input");
      return;
    }

    onComplete(response.payload);
  }, [description, onComplete]);

  const charCount = description.length;
  const isValid = charCount >= MIN_DESCRIPTION_LENGTH;

  // ─── Input phase ─────────────────────────────────────────────────────────────
  if (phase === "input") {
    return (
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Describí tu producto</DialogTitle>
          <DialogDescription>
            Contanos sobre tu producto y la IA completará los datos automáticamente.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          {error && (
            <div className="flex items-start gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              {error}
            </div>
          )}

          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ej: remera de algodón para mujer, talle M, disponible en blanco y negro, ideal para uso diario..."
            rows={5}
            maxLength={MAX_DESCRIPTION_LENGTH}
            className="resize-none"
            autoFocus
          />

          <div className="flex justify-end">
            <span className={`text-xs ${charCount > MAX_DESCRIPTION_LENGTH * 0.9 ? "text-destructive" : "text-muted-foreground"}`}>
              {charCount}/{MAX_DESCRIPTION_LENGTH}
            </span>
          </div>
        </div>

        <DialogFooter className="flex justify-between flex-row">
          <div className="flex gap-2">
            <Button variant="outline" onClick={onGoBack}>Volver</Button>
            <Button variant="outline" onClick={onCancel}>Cancelar</Button>
          </div>
          <Button onClick={handleSubmit} disabled={!isValid}>
            <Sparkles className="mr-2 size-4" />
            Generar datos
          </Button>
        </DialogFooter>
      </DialogContent>
    );
  }

  // ─── Processing phase ─────────────────────────────────────────────────────────
  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Generando datos</DialogTitle>
        <DialogDescription>
          La IA está creando la ficha de tu producto...
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col items-center gap-6 py-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">
            Esto puede tardar unos segundos...
          </p>
        </div>
        {description && (
          <p className="max-w-xs text-center text-xs italic text-muted-foreground line-clamp-3">
            &quote;{description.length > 80 ? `${description.slice(0, 80)}...` : description}&quote;
          </p>
        )}
      </div>
    </DialogContent>
  );
}
