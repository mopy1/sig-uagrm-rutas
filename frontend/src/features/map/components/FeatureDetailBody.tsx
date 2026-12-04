"use client";

import type { SelectedFeature } from "@/types/campus";

interface FeatureDetailBodyProps {
  selected: SelectedFeature;
}

export function FeatureDetailBody({ selected }: FeatureDetailBodyProps) {
  if (selected.kind === "building") {
    const { descripcion } = selected.feature.properties;
    if (!descripcion) return null;
    return (
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        {descripcion}
      </p>
    );
  }

  const p = selected.feature.properties;
  const [lng, lat] = selected.feature.geometry.coordinates;

  return (
    <div className="mt-2.5 space-y-1 text-xs text-muted-foreground">
      <p>
        Código: <span className="font-metric font-medium text-foreground">{p.codigo}</span>
      </p>
      {p.edificio_nombre && (
        <p>
          Edificio: <span className="font-medium text-foreground">{p.edificio_nombre}</span>
        </p>
      )}
      <p>
        Coordenadas:{" "}
        <span className="font-metric text-foreground">
          {lat.toFixed(6)}, {lng.toFixed(6)}
        </span>
      </p>
    </div>
  );
}
