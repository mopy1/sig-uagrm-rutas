"use client";

import { useState } from "react";
import { Loader2, LocateFixed, MapPin, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlaceSearchInput } from "@/features/routing/components/PlaceSearchInput";
import type { SearchablePlace } from "@/types/campus";

interface OriginSelectorRowProps {
  places: SearchablePlace[];
  origin: SearchablePlace | null;
  defaultOriginLabel: string;
  locatingGps: boolean;
  pickingOrigin: boolean;
  onOriginChange: (place: SearchablePlace | null) => void;
  onLocateUser: () => void;
  onRequestMapPick: () => void;
}

export function OriginSelectorRow({
  places,
  origin,
  defaultOriginLabel,
  locatingGps,
  pickingOrigin,
  onOriginChange,
  onLocateUser,
  onRequestMapPick,
}: OriginSelectorRowProps) {
  const [editing, setEditing] = useState(false);

  if (editing || pickingOrigin) {
    return (
      <div className="space-y-1.5 rounded-xl border border-border/80 bg-muted/35 p-2">
        <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
          <span>¿Desde dónde salís?</span>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="inline-flex items-center gap-0.5 text-foreground hover:text-primary"
          >
            <X className="size-3" />
            Listo
          </button>
        </div>
        <PlaceSearchInput
          label="Origen"
          placeholder="Buscar entrada, módulo o punto..."
          places={places}
          value={origin}
          pickingActive={pickingOrigin}
          onSelect={(place) => {
            onOriginChange(place);
            if (place) setEditing(false);
          }}
          onRequestMapPick={onRequestMapPick}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-muted/45 px-2.5 py-1.5">
      <div className="flex min-w-0 items-center gap-1.5 text-xs">
        <MapPin className="size-3.5 shrink-0 text-emerald-600" />
        <span className="shrink-0 text-muted-foreground">Desde:</span>
        <span className="truncate font-medium text-foreground">
          {origin?.nombre ?? defaultOriginLabel}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={locatingGps}
          onClick={onLocateUser}
          className="h-6 px-1.5 text-[11px]"
        >
          {locatingGps ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <LocateFixed data-icon="inline-start" />}
          Mi GPS
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => setEditing(true)}
          className="h-6 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
        >
          <Pencil data-icon="inline-start" />
          Cambiar
        </Button>
      </div>
    </div>
  );
}
