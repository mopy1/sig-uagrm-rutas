"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { verifyCampoPin } from "@/lib/campus-data";

interface PinGateCardProps {
  onVerified: (pin: string) => void;
}

export function PinGateCard({ onVerified }: PinGateCardProps) {
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const cleaned = pin.trim();
    if (!cleaned) {
      setError("Ingresa el PIN de administrador de campo.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const valid = await verifyCampoPin(cleaned);
      if (!valid) {
        setError("PIN incorrecto. Verifica las credenciales del relevamiento.");
        return;
      }
      onVerified(cleaned);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo validar el PIN.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-muted/40 p-4">
      <div className="mb-4 w-full max-w-sm">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="size-3.5" />
          Volver al mapa
        </Link>
      </div>

      <Card className="w-full max-w-sm shadow-lg">
        <CardHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <ShieldCheck className="size-5" />
          </div>
          <CardTitle className="text-base font-bold">
            Relevamiento en campo UAGRM
          </CardTitle>
          <CardDescription>
            Acceso exclusivo para brigada SIG. Ingresa el PIN para registrar,
            editar y gestionar puntos de seguridad y acceso del campus.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <label htmlFor="campo-pin" className="text-xs font-medium text-foreground">
                PIN de administrador
              </label>
              <Input
                id="campo-pin"
                type="password"
                autoComplete="current-password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Ingresa el PIN de campo"
                disabled={submitting}
              />
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              ) : (
                <KeyRound data-icon="inline-start" />
              )}
              Validar acceso
            </Button>

            {process.env.NODE_ENV === "development" && (
              <p className="text-center text-[11px] text-muted-foreground">
                Entorno local: consulta <span className="font-metric">CAMPUS_ADMIN_PIN</span> en <span className="font-metric">.env.example</span>.
              </p>
            )}
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
