"use client";

import { useState } from "react";
import { Flame, Loader2, MapPin, PlusCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PoiTypeSelector } from "@/features/field-admin/components/PoiTypeSelector";
import { formatGoogleLatLng } from "@/features/field-admin/lib/parse-coordinates";
import { createCampoPoi } from "@/lib/campus-data";
import type { PoisFeatureCollection, PoiType } from "@/types/campus";

interface PoiFormCardProps {
  pin: string;
  coordinates: [number, number];
  onCreated: (puntos: PoisFeatureCollection) => void;
}

export function PoiFormCard({ pin, coordinates, onCreated }: PoiFormCardProps) {
  const [tipo, setTipo] = useState<PoiType>("EXTINTOR");
  const [nombre, setNombre] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const resolvedName = tipo === "EXTINTOR" ? "Extinguidor" : nombre.trim();
    if (!resolvedName) {
      toast.warning("Escribe el nombre del punto.");
      return;
    }
    setSaving(true);
    try {
      const { feature, puntos } = await createCampoPoi(pin, {
        tipo,
        nombre: resolvedName,
        coordinates,
      });
      onCreated(puntos);
      setNombre("");
      toast.success(`Punto ${feature.properties.codigo} guardado correctamente.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al guardar el punto.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Nuevo punto marcado</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3">
          <PoiTypeSelector value={tipo} onChange={setTipo} />

          {tipo === "EXTINTOR" ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-border/80 bg-muted/40 px-3 py-2.5">
              <Flame className="mt-0.5 size-4 shrink-0 text-red-600" />
              <div className="space-y-0.5 text-xs">
                <p className="font-semibold text-foreground">Extinguidor</p>
                <p className="text-muted-foreground">
                  Se guardará como Extinguidor en las coordenadas marcadas.
                </p>
              </div>
            </div>
          ) : (
            <Input
              required
              placeholder="Nombre del punto"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          )}

          <div className="flex items-center gap-1.5 font-metric text-xs text-muted-foreground">
            <MapPin className="size-3.5 shrink-0 text-primary" />
            <span>{formatGoogleLatLng(coordinates)}</span>
          </div>

          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? (
              <Loader2 data-icon="inline-start" className="animate-spin" />
            ) : (
              <PlusCircle data-icon="inline-start" />
            )}
            Guardar punto
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
