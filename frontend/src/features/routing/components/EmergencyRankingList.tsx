"use client";

import { DoorOpen, Flame, Stethoscope, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { EmergencyTargetKind } from "@/features/routing/components/EmergencyQuickBar";
import { formatDistance } from "@/features/routing/lib/dijkstra";
import type { RankedPoiItem } from "@/features/routing/lib/spatial-queries";

interface EmergencyRankingListProps {
  kind: EmergencyTargetKind;
  items: RankedPoiItem[];
  activeDestinationId: string | null;
  onSelect: (item: RankedPoiItem) => void;
  onClose: () => void;
}

const TITLES: Record<EmergencyTargetKind, string> = {
  extintor: "Todos los extinguidores",
  medico: "Centros médicos y botiquines",
  salida: "Salidas y entradas",
};

export function EmergencyRankingList({
  kind,
  items,
  activeDestinationId,
  onSelect,
  onClose,
}: EmergencyRankingListProps) {
  if (items.length === 0) return null;

  const Icon = kind === "extintor" ? Flame : kind === "medico" ? Stethoscope : DoorOpen;
  const iconColor =
    kind === "extintor" ? "text-red-600" : kind === "medico" ? "text-emerald-600" : "text-orange-600";

  return (
    <div className="space-y-1.5 rounded-xl border border-border/80 bg-muted/35 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Icon className={`size-3.5 shrink-0 ${iconColor}`} />
          <p className="truncate text-xs font-semibold text-foreground">{TITLES[kind]}</p>
          <Badge variant="secondary" className="font-metric h-4 px-1.5 text-[10px]">
            {items.length}
          </Badge>
        </div>
        <Button type="button" variant="ghost" size="icon-xs" onClick={onClose} aria-label="Cerrar lista">
          <X />
        </Button>
      </div>

      <p className="text-[11px] text-muted-foreground">
        Ordenados del más cercano al más lejano caminando:
      </p>

      <div className="max-h-52 space-y-1 overflow-y-auto pr-0.5">
        {items.map((item, idx) => {
          const { id, codigo, nombre, edificio_nombre } = item.poi.properties;
          const coords = item.poi.geometry.coordinates;
          const isActive = item.place.id === activeDestinationId;
          const fallback = `${coords[1].toFixed(5)}, ${coords[0].toFixed(5)}`;
          const detail = [codigo, edificio_nombre || fallback].filter(Boolean).join(" · ");

          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(item)}
              className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                isActive
                  ? "border-primary bg-primary/8 shadow-xs"
                  : "border-border/70 bg-card hover:border-primary/40 hover:bg-accent/50"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={`font-metric flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                    idx === 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-foreground">{nombre}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{detail}</p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-metric text-xs font-semibold text-primary">
                  {formatDistance(item.distanceM)}
                </p>
                <p className="font-metric text-[10px] text-muted-foreground">
                  {item.durationMin} min
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
