"use client";

import { DoorOpen, Flame, Stethoscope } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { POI_TYPE_LABELS } from "@/features/map/config";
import { formatDistance } from "@/features/routing/lib/dijkstra";
import type { NearbySafetyPoint, PoiFeature } from "@/types/campus";

interface SafetyAlongRouteListProps {
  safetyPoints: NearbySafetyPoint[];
  onSelectPoi: (poi: PoiFeature) => void;
}

export function SafetyAlongRouteList({
  safetyPoints,
  onSelectPoi,
}: SafetyAlongRouteListProps) {
  if (safetyPoints.length === 0) return null;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-foreground">
          En tu camino (seguridad y salud)
        </p>
        <Badge variant="secondary" className="font-metric text-[11px]">
          {safetyPoints.length}
        </Badge>
      </div>

      <div className="max-h-40 space-y-1 overflow-y-auto pr-0.5">
        {safetyPoints.map(({ poi, alongRouteM }) => {
          const { id, tipo, nombre, codigo } = poi.properties;
          const Icon =
            tipo === "EXTINTOR"
              ? Flame
              : tipo === "CENTRO_MEDICO" || tipo === "BOTIQUIN"
                ? Stethoscope
                : DoorOpen;

          const iconColor =
            tipo === "EXTINTOR"
              ? "text-red-600"
              : tipo === "CENTRO_MEDICO" || tipo === "BOTIQUIN"
                ? "text-emerald-600"
                : "text-orange-600";

          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectPoi(poi)}
              className="flex w-full items-center justify-between gap-2 rounded-lg border border-border/70 bg-card px-2.5 py-1.5 text-left transition-colors hover:border-primary/40 hover:bg-accent/60"
            >
              <div className="flex min-w-0 items-center gap-2">
                <Icon className={`size-4 shrink-0 ${iconColor}`} />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-foreground">
                    {nombre}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {POI_TYPE_LABELS[tipo]} · {codigo}
                  </p>
                </div>
              </div>
              <span className="font-metric shrink-0 text-[11px] font-medium text-primary">
                {formatDistance(alongRouteM)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
