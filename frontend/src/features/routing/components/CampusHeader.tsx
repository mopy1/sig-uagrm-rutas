"use client";

import { ChevronDown, ChevronUp, Compass, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CampusHeaderProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenNearby: () => void;
}

export function CampusHeader({
  collapsed,
  onToggleCollapse,
  onOpenNearby,
}: CampusHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-border/75 px-3.5 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
          <Navigation className="size-4" />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-bold tracking-tight text-foreground">
            Guía UAGRM
          </h1>
          <p className="truncate text-[11px] text-muted-foreground">
            Rutas y seguridad del campus
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Button variant="outline" size="xs" onClick={onOpenNearby} className="text-xs">
          <Compass data-icon="inline-start" />
          Cerca de mí
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={onToggleCollapse}
          className="md:hidden"
          aria-label={collapsed ? "Mostrar buscador" : "Ocultar buscador"}
        >
          {collapsed ? <ChevronDown /> : <ChevronUp />}
        </Button>
      </div>
    </div>
  );
}
