"use client";

import { useRef } from "react";
import { useFieldMiniMap } from "@/features/field-admin/hooks/useFieldMiniMap";
import type { CampusDataset, PoiFeature } from "@/types/campus";

export interface FieldMiniMapProps {
  dataset: CampusDataset;
  coordinates: [number, number];
  selectedPoiId: string | null;
  allowPickPoi: boolean;
  onMovePin: (coords: [number, number]) => void;
  onSelectPoi: (poi: PoiFeature) => void;
}

export default function FieldMiniMap({
  dataset,
  coordinates,
  selectedPoiId,
  allowPickPoi,
  onMovePin,
  onSelectPoi,
}: FieldMiniMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useFieldMiniMap({
    containerRef,
    dataset,
    coordinates,
    selectedPoiId,
    allowPickPoi,
    onMovePin,
    onSelectPoi,
  });

  return (
    <div
      ref={containerRef}
      className="h-64 w-full overflow-hidden rounded-xl border border-border shadow-xs sm:h-72"
      aria-label="Mapa de relevamiento en campo UAGRM"
    />
  );
}
