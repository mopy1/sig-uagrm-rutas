"use client";

import { useState } from "react";
import { Flame, Loader2, MapPin, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PoiTypeSelector } from "@/features/field-admin/components/PoiTypeSelector";
import { formatGoogleLatLng } from "@/features/field-admin/lib/parse-coordinates";
import { updateCampoPoi } from "@/lib/campus-data";
import type { PoiFeature, PoisFeatureCollection, PoiType } from "@/types/campus";

interface PoiEditCardProps {
  pin: string;
  puntos: PoisFeatureCollection;
  selectedPoi: PoiFeature | null;
  coordinates: [number, number];
  onSelectPoi: (poi: PoiFeature) => void;
  onUpdated: (puntos: PoisFeatureCollection, updated: PoiFeature) => void;
}

export function PoiEditCard({ pin, puntos, selectedPoi, coordinates, onSelectPoi, onUpdated }: PoiEditCardProps) {
  const selectedId = selectedPoi?.properties.id ?? null;
  const [draft, setDraft] = useState<{ id: string; tipo: PoiType; nombre: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const hasDraft = draft !== null && draft.id === selectedId;
  const tipo: PoiType = hasDraft ? draft.tipo : (selectedPoi?.properties.tipo ?? "EXTINTOR");
  const defaultName = selectedPoi && selectedPoi.properties.tipo !== "EXTINTOR" ? selectedPoi.properties.nombre : "";
  const nombre = hasDraft ? draft.nombre : defaultName;

  const handleSave = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!selectedPoi) return;
    const resolvedName = tipo === "EXTINTOR" ? "Extinguidor" : nombre.trim();
    if (!resolvedName) return void toast.warning("Escribe el nombre del punto.");
    setSaving(true);
    try {
      const { feature, puntos: nextPuntos } = await updateCampoPoi(pin, {
        id: selectedPoi.properties.id, tipo, nombre: resolvedName, coordinates,
      });
      setDraft(null);
      onUpdated(nextPuntos, feature);
      toast.success(`Punto ${feature.properties.codigo} actualizado.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo actualizar.");
    } finally {
      setSaving(false);
    }
  };

  const selectedLabel = selectedPoi ? `${selectedPoi.properties.codigo} · ${selectedPoi.properties.nombre}` : undefined;

  return (
    <Card size="sm">
      <CardHeader><CardTitle>Editar punto marcado</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <Select
          value={selectedId}
          onValueChange={(id) => {
            const match = puntos.features.find((f) => f.properties.id === id);
            if (match) onSelectPoi(match);
          }}
        >
          <SelectTrigger className="w-full text-xs">
            <SelectValue placeholder="Elegir punto marcado...">{selectedLabel}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {puntos.features.map((f) => (
              <SelectItem key={f.properties.id} value={f.properties.id}>
                {f.properties.codigo} · {f.properties.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {!selectedPoi ? (
          <p className="py-3 text-xs text-muted-foreground">
            Toca un punto marcado en el mapa o elígelo en la lista superior para editarlo.
          </p>
        ) : (
          <form onSubmit={handleSave} className="space-y-3">
            <PoiTypeSelector value={tipo} onChange={(nextTipo) => selectedId && setDraft({ id: selectedId, tipo: nextTipo, nombre })} />
            {tipo === "EXTINTOR" ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-border/80 bg-muted/40 px-3 py-2.5 text-xs">
                <Flame className="mt-0.5 size-4 shrink-0 text-red-600" />
                <div>
                  <p className="font-semibold text-foreground">Extinguidor</p>
                  <p className="text-muted-foreground">Se guardará como Extinguidor en las coordenadas marcadas.</p>
                </div>
              </div>
            ) : (
              <Input required placeholder="Nombre del punto" value={nombre} onChange={(e) => selectedId && setDraft({ id: selectedId, tipo, nombre: e.target.value })} />
            )}
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="size-3.5 shrink-0 text-primary" />
              <span className="font-metric text-foreground">{formatGoogleLatLng(coordinates)}</span>
              <span className="truncate">· Ajustable en mapa, GPS o Google Maps</span>
            </p>
            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Save data-icon="inline-start" />}
              Guardar cambios
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
