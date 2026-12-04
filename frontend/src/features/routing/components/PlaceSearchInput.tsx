"use client";

import { useMemo, useState } from "react";
import { Crosshair, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PlaceSuggestionList } from "@/features/routing/components/PlaceSuggestionList";
import { normalizeText } from "@/features/routing/lib/spatial-queries";
import type { SearchablePlace } from "@/types/campus";

interface PlaceSearchInputProps {
  label: string;
  placeholder: string;
  places: SearchablePlace[];
  value: SearchablePlace | null;
  pickingActive: boolean;
  onSelect: (place: SearchablePlace | null) => void;
  onRequestMapPick: () => void;
}

export function PlaceSearchInput({
  label,
  placeholder,
  places,
  value,
  pickingActive,
  onSelect,
  onRequestMapPick,
}: PlaceSearchInputProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const displayText = open ? query : value?.nombre ?? query;
  const q = normalizeText(query);

  const suggestions = useMemo(() => {
    if (!q) return places.slice(0, 6);
    return places
      .filter((p) => normalizeText(`${p.codigo} ${p.nombre} ${p.subtitulo}`).includes(q))
      .slice(0, 7);
  }, [places, q]);

  return (
    <div className="relative">
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label={label}
            value={displayText}
            placeholder={placeholder}
            className="h-9 bg-background pr-7 pl-8 text-xs shadow-xs"
            onFocus={() => {
              setQuery(value ? "" : query);
              setOpen(true);
            }}
            onBlur={() => window.setTimeout(() => setOpen(false), 160)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
          />
          {value && (
            <button
              type="button"
              onClick={() => {
                onSelect(null);
                setQuery("");
              }}
              aria-label={`Limpiar ${label.toLowerCase()}`}
              className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant={pickingActive ? "secondary" : "outline"}
                size="icon-sm"
                className="size-9 shrink-0"
                onClick={onRequestMapPick}
                aria-label={`Tocar ${label.toLowerCase()} en el mapa`}
              />
            }
          >
            <Crosshair className={pickingActive ? "text-primary" : undefined} />
          </TooltipTrigger>
          <TooltipContent side="right">Tocar punto en el mapa</TooltipContent>
        </Tooltip>
      </div>

      {open && (
        <PlaceSuggestionList
          suggestions={suggestions}
          emptyHeading={!q ? "Destinos frecuentes en la UAGRM" : undefined}
          onPick={(place) => {
            onSelect(place);
            setQuery(place.nombre);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
