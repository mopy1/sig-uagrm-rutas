"use client";

import { AlertTriangle, ArrowUpDown, Footprints, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { GuidanceStatusBox } from "@/features/routing/components/GuidanceStatusBox";
import { formatDistance } from "@/features/routing/lib/dijkstra";
import type { ActiveGuidanceState, RouteResult } from "@/types/campus";

interface RouteSummaryCardProps {
  route: RouteResult | null;
  guidance: ActiveGuidanceState;
  onSwapPlaces: () => void;
  onClearRoute: () => void;
  onStartGps: () => void;
  onStartSimulation: () => void;
  onToggleSimulatedDeviation: () => void;
  onStopGuidance: () => void;
}

export function RouteSummaryCard({
  route,
  guidance,
  onSwapPlaces,
  onClearRoute,
  onStartGps,
  onStartSimulation,
  onToggleSimulatedDeviation,
  onStopGuidance,
}: RouteSummaryCardProps) {
  if (!route) return null;

  return (
    <div className="space-y-2.5 rounded-xl border border-border/80 bg-muted/40 p-3">
      {!route.found && (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>Sin ruta disponible</AlertTitle>
          <AlertDescription>{route.reason}</AlertDescription>
        </Alert>
      )}

      {route.found && (
        <>
          <div className="flex items-center justify-between gap-2 rounded-lg bg-card px-3 py-2 ring-1 ring-border/70">
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Footprints className="size-4" />
              </div>
              <div>
                <p className="font-metric text-base leading-tight font-bold text-foreground">
                  {route.durationMin} min
                  <span className="ml-1.5 text-xs font-medium text-muted-foreground">
                    · {formatDistance(route.distanceM)}
                  </span>
                </p>
                <p className="text-[11px] text-muted-foreground">Caminata estimada</p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              <Button type="button" variant="ghost" size="icon-xs" onClick={onSwapPlaces} aria-label="Invertir origen y destino">
                <ArrowUpDown />
              </Button>
              <Button type="button" variant="ghost" size="icon-xs" onClick={onClearRoute} aria-label="Quitar ruta">
                <X />
              </Button>
            </div>
          </div>

          <GuidanceStatusBox
            guidance={guidance}
            onStartGps={onStartGps}
            onStartSimulation={onStartSimulation}
            onToggleSimulatedDeviation={onToggleSimulatedDeviation}
            onStopGuidance={onStopGuidance}
          />
        </>
      )}
    </div>
  );
}
