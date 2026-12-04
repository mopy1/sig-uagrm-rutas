"use client";

import { AlertTriangle, Footprints, Navigation, Play, Square } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { formatDistance } from "@/features/routing/lib/dijkstra";
import type { ActiveGuidanceState } from "@/types/campus";

interface GuidanceStatusBoxProps {
  guidance: ActiveGuidanceState;
  onStartGps: () => void;
  onStartSimulation: () => void;
  onToggleSimulatedDeviation: () => void;
  onStopGuidance: () => void;
}

export function GuidanceStatusBox({
  guidance,
  onStartGps,
  onStartSimulation,
  onToggleSimulatedDeviation,
  onStopGuidance,
}: GuidanceStatusBoxProps) {
  const isGuiding = guidance.status !== "idle";

  return (
    <div className="space-y-2">
      {guidance.isDeviated && (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>Desvío de ruta detectado</AlertTitle>
          <AlertDescription>
            Te alejaste{" "}
            <span className="font-metric font-semibold">
              {guidance.distanceToRouteM.toFixed(1)} m
            </span>{" "}
            del sendero (límite 15 m). Retorna hacia la ruta azul.
          </AlertDescription>
        </Alert>
      )}

      {guidance.error && (
        <p className="text-xs text-destructive">{guidance.error}</p>
      )}

      {isGuiding ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              <Footprints className="size-3.5 text-primary" />
              {guidance.status === "gps" ? "Guía GPS activa" : "Simulación activa"}
            </span>
            <span className="font-metric">
              Restan {formatDistance(guidance.remainingDistanceM)}
            </span>
          </div>
          <div className="flex gap-1.5">
            <Button size="sm" className="flex-1" onClick={onStopGuidance}>
              <Square data-icon="inline-start" />
              Detener guía
            </Button>
            {guidance.status === "simulated" && (
              <Button variant="outline" size="sm" onClick={onToggleSimulatedDeviation}>
                {guidance.deviationSimulated ? "Volver a ruta" : "Probar desvío"}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex gap-1.5">
          <Button size="sm" className="flex-1" onClick={onStartGps}>
            <Navigation data-icon="inline-start" />
            Iniciar guía GPS
          </Button>
          <Button variant="outline" size="sm" onClick={onStartSimulation}>
            <Play data-icon="inline-start" />
            Ver recorrido
          </Button>
        </div>
      )}
    </div>
  );
}
