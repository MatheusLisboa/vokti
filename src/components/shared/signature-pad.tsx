"use client";

import { useEffect, useRef } from "react";
import SignaturePad from "signature_pad";
import { Button } from "@/components/ui/button";

interface SignaturePadFieldProps {
  onSave: (dataUrl: string) => void;
  disabled?: boolean;
}

export function SignaturePadField({ onSave, disabled }: SignaturePadFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<SignaturePad | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = canvas.offsetWidth * ratio;
    canvas.height = canvas.offsetHeight * ratio;
    canvas.getContext("2d")?.scale(ratio, ratio);

    padRef.current = new SignaturePad(canvas, {
      backgroundColor: "rgb(248, 250, 252)",
      penColor: "rgb(15, 23, 42)",
    });

    return () => {
      padRef.current?.off();
    };
  }, []);

  return (
    <div className="space-y-2">
      <canvas
        ref={canvasRef}
        className="h-36 w-full touch-none rounded-xl border border-border"
      />
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => padRef.current?.clear()}
        >
          Limpar
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={disabled}
          onClick={() => {
            if (!padRef.current || padRef.current.isEmpty()) return;
            onSave(padRef.current.toDataURL("image/png"));
          }}
        >
          Salvar assinatura
        </Button>
      </div>
    </div>
  );
}
