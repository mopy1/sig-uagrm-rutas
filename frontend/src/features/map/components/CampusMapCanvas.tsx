"use client";

import { useRef } from "react";
import { Crosshair, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useCampusMap,
  type UseCampusMapParams,
} from "@/features/map/hooks/useCampusMap";

export type CampusMapCanvasProps = Omit<UseCampusMapParams, "containerRef"> & {
  onCancelPick: () => void;
  onClearSpatialHighlight: () => void;
};

export default function CampusMapCanvas(props: CampusMapCanvasProps) {
  const {
    pickTarget,
    spatialHighlight,
    onCancelPick,
    onClearSpatialHighlight,
    ...mapParams
  } = props;
  const containerRef = useRef<HTMLDivElement | null>(null);

  useCampusMap({ containerRef, pickTarget, spatialHighlight, ...mapParams });

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="Mapa 3D interactivo del Campus UAGRM"
      />

      {pickTarget && (
        <div className="pointer-events-auto absolute top-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-primary/30 bg-card/95 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-lg backdrop-blur-md">
          <Crosshair className="size-3.5 text-primary" />
          <span>
            Haz clic en el mapa para fijar el{" "}
            {pickTarget === "origin" ? "punto de origen" : "destino"}
          </span>
          <Button variant="ghost" size="icon-xs" onClick={onCancelPick} aria-label="Cancelar selección">
            <X />
          </Button>
        </div>
      )}

      {spatialHighlight && spatialHighlight.kind !== "none" && !pickTarget && (
        <div className="pointer-events-auto absolute top-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-sky-500/35 bg-card/95 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-md backdrop-blur-md">
          <span className="size-2 rounded-full bg-sky-600" />
          <span>Consulta activa: {spatialHighlight.label}</span>
          <Button variant="ghost" size="icon-xs" onClick={onClearSpatialHighlight} aria-label="Limpiar consulta">
            <X />
          </Button>
        </div>
      )}
    </div>
  );
}
