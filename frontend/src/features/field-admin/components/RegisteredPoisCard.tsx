"use client";

import { useState } from "react";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { POI_TYPE_LABELS } from "@/features/map/config";
import { deleteCampoPoi } from "@/lib/campus-data";
import type { PoiFeature, PoisFeatureCollection } from "@/types/campus";

interface RegisteredPoisCardProps {
  pin: string;
  puntos: PoisFeatureCollection;
  onEditPoi: (poi: PoiFeature) => void;
  onDeleted: (puntos: PoisFeatureCollection, deletedId: string) => void;
}

export function RegisteredPoisCard({ pin, puntos, onEditPoi, onDeleted }: RegisteredPoisCardProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (id: string, nombre: string) => {
    setDeletingId(id);
    try {
      const { puntos: nextPuntos, deletedId } = await deleteCampoPoi(pin, id);
      onDeleted(nextPuntos, deletedId);
      toast.success(`Punto "${nombre}" eliminado.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo eliminar.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-sm">
          <span>Puntos registrados</span>
          <Badge variant="secondary" className="font-metric">{puntos.features.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="max-h-80 space-y-1.5 overflow-y-auto">
        {puntos.features.length === 0 ? (
          <p className="text-xs text-muted-foreground">Aún no hay puntos registrados.</p>
        ) : (
          puntos.features.map((f) => {
            const p = f.properties;
            const [lng, lat] = f.geometry.coordinates;
            const busy = deletingId === p.id;
            return (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg border border-border/80 px-2.5 py-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline" className="font-metric text-[10px]">{p.codigo}</Badge>
                    <span className="truncate text-xs font-medium text-foreground">{p.nombre}</span>
                  </div>
                  <p className="mt-0.5 font-metric text-[11px] text-muted-foreground">
                    {POI_TYPE_LABELS[p.tipo]} · {lat.toFixed(5)}, {lng.toFixed(5)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    disabled={busy}
                    onClick={() => onEditPoi(f)}
                    aria-label={`Editar ${p.nombre}`}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon-sm"
                    disabled={busy}
                    onClick={() => handleDelete(p.id, p.nombre)}
                    aria-label={`Eliminar ${p.nombre}`}
                  >
                    {busy ? <Loader2 className="animate-spin" /> : <Trash2 />}
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
