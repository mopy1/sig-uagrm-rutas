"use client";

import {
  Building2,
  Flame,
  MapPin,
  Navigation,
  ShieldAlert,
  Stethoscope,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeatureDetailBody } from "@/features/map/components/FeatureDetailBody";
import {
  BUILDING_CATEGORY_LABELS,
  POI_TYPE_LABELS,
} from "@/features/map/config";
import type { SelectedFeature } from "@/types/campus";

interface FeatureDetailCardProps {
  selected: SelectedFeature;
  onSetDestination: (selected: SelectedFeature) => void;
  onSetOrigin: (selected: SelectedFeature) => void;
  onClose: () => void;
}

export function FeatureDetailCard({
  selected,
  onSetDestination,
  onSetOrigin,
  onClose,
}: FeatureDetailCardProps) {
  const isBuilding = selected.kind === "building";
  const nombre = selected.feature.properties.nombre;
  const subtitle = isBuilding
    ? `${BUILDING_CATEGORY_LABELS[selected.feature.properties.categoria]} · ${selected.feature.properties.pisos} ${selected.feature.properties.pisos === 1 ? "piso" : "pisos"}`
    : POI_TYPE_LABELS[selected.feature.properties.tipo];

  const Icon = isBuilding
    ? Building2
    : selected.feature.properties.tipo === "EXTINTOR"
      ? Flame
      : selected.feature.properties.categoria === "salud"
        ? Stethoscope
        : ShieldAlert;

  return (
    <div className="pointer-events-auto w-full max-w-sm rounded-2xl border border-border/80 bg-card/95 p-3.5 shadow-xl backdrop-blur-md">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
            <Icon className="size-4" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-foreground">{nombre}</h3>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        <Button variant="ghost" size="icon-xs" onClick={onClose} aria-label="Cerrar ficha">
          <X />
        </Button>
      </div>

      <FeatureDetailBody selected={selected} />

      <div className="mt-3 flex items-center gap-2">
        <Button size="sm" className="flex-1" onClick={() => onSetDestination(selected)}>
          <Navigation data-icon="inline-start" />
          Cómo llegar
        </Button>
        <Button variant="outline" size="sm" onClick={() => onSetOrigin(selected)}>
          <MapPin data-icon="inline-start" />
          Salir de aquí
        </Button>
      </div>
    </div>
  );
}
