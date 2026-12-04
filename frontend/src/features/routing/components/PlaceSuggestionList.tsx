"use client";

import { Building2, DoorOpen, Flame, MapPin, Stethoscope } from "lucide-react";
import type { SearchablePlace } from "@/types/campus";

interface PlaceSuggestionListProps {
  suggestions: SearchablePlace[];
  emptyHeading?: string;
  onPick: (place: SearchablePlace) => void;
}

function getPlaceIcon(place: SearchablePlace) {
  if (place.kind === "building") return { Icon: Building2, cls: "text-primary" };
  if (place.categoria === "EXTINTOR") return { Icon: Flame, cls: "text-red-600" };
  if (place.categoria === "CENTRO_MEDICO" || place.categoria === "BOTIQUIN") {
    return { Icon: Stethoscope, cls: "text-emerald-600" };
  }
  if (place.categoria === "ENTRADA" || place.categoria === "SALIDA_EMERGENCIA") {
    return { Icon: DoorOpen, cls: "text-orange-600" };
  }
  return { Icon: MapPin, cls: "text-muted-foreground" };
}

export function PlaceSuggestionList({
  suggestions,
  emptyHeading,
  onPick,
}: PlaceSuggestionListProps) {
  if (suggestions.length === 0) return null;

  return (
    <div className="absolute right-0 left-0 z-40 mt-1 max-h-60 overflow-y-auto rounded-xl border border-border bg-popover p-1.5 shadow-xl">
      {emptyHeading && (
        <p className="px-2 pt-0.5 pb-1 text-[11px] font-medium text-muted-foreground">
          {emptyHeading}
        </p>
      )}
      {suggestions.map((place) => {
        const { Icon, cls } = getPlaceIcon(place);
        return (
          <button
            key={place.id}
            type="button"
            onMouseDown={(ev) => {
              ev.preventDefault();
              onPick(place);
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-accent"
          >
            <Icon className={`size-4 shrink-0 ${cls}`} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-foreground">
                {place.nombre}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {place.subtitulo}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
