"use client";

import { useMemo, useState } from "react";
import { Loader2, LocateFixed, MapPin, Navigation, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CAMPUS_CENTER } from "@/features/map/config";
import { formatDistance } from "@/features/routing/lib/dijkstra";
import { getNearbyPlaces, normalizeText, type NearbyFilter } from "@/features/routing/lib/spatial-queries";
import type { CampusDataset, SearchablePlace, SelectedFeature } from "@/types/campus";

interface NearbyPlacesTabProps {
  dataset: CampusDataset;
  origin: SearchablePlace | null;
  locatingGps: boolean;
  onLocateUser: () => void;
  onInspectFeature: (feature: SelectedFeature) => void;
  onRouteToPlace: (place: SearchablePlace, feature?: SelectedFeature) => void;
}

const FILTERS: { value: NearbyFilter; label: string }[] = [
  { value: "todo", label: "Todo" },
  { value: "extintores", label: "Extinguidores" },
  { value: "salud", label: "Salud" },
  { value: "edificios", label: "Módulos" },
  { value: "entradas", label: "Salidas y entradas" },
];

export function NearbyPlacesTab({ dataset, origin, locatingGps, onLocateUser, onInspectFeature, onRouteToPlace }: NearbyPlacesTabProps) {
  const [filter, setFilter] = useState<NearbyFilter>("todo");
  const [search, setSearch] = useState("");
  const originCoords = origin?.coordinates ?? CAMPUS_CENTER;
  const originLabel = origin?.nombre ?? "Centro del Campus UAGRM";
  const q = normalizeText(search);

  const items = useMemo(() => {
    const all = getNearbyPlaces({ originCoords, dataset, filter, limit: 150 }).filter(
      (i) => i.id !== origin?.id
    );
    if (!q) return all.slice(0, 30);
    return all
      .filter((i) => normalizeText(`${i.nombre} ${i.badge} ${i.subtitulo}`).includes(q))
      .slice(0, 30);
  }, [originCoords, origin?.id, dataset, filter, q]);

  return (
    <div className="min-w-0 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-muted/40 px-3 py-2">
        <div className="min-w-0 flex-1 text-xs">
          <span className="text-muted-foreground">Desde: </span>
          <span className="font-semibold text-foreground">{originLabel}</span>
        </div>
        <Button variant="outline" size="xs" className="shrink-0" disabled={locatingGps} onClick={onLocateUser}>
          {locatingGps ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <LocateFixed data-icon="inline-start" />}
          Mi GPS
        </Button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar módulo, facultad o punto..." className="h-8 w-full pl-8 text-xs" />
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
              filter === f.value
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="max-h-[48dvh] divide-y divide-border overflow-y-auto rounded-xl border border-border sm:max-h-80">
        {items.length === 0 ? (
          <p className="p-5 text-center text-xs text-muted-foreground">No se encontraron lugares con ese filtro.</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground">{item.nombre}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Badge variant="secondary" className="font-metric h-4 px-1.5 text-[10px]">
                    {formatDistance(item.distanceM)}
                  </Badge>
                  <span className="truncate">{item.badge}</span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button variant="ghost" size="icon-xs" onClick={() => onInspectFeature(item.selectedFeature)} aria-label={`Ver ${item.nombre}`}>
                  <MapPin />
                </Button>
                <Button size="xs" onClick={() => onRouteToPlace(item.place, item.selectedFeature)}>
                  <Navigation data-icon="inline-start" />
                  Ir
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
