"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { FeatureDetailCard } from "@/features/map/components/FeatureDetailCard";
import { MapFloatingControls } from "@/features/map/components/MapFloatingControls";
import { MapLegendPanel } from "@/features/map/components/MapLegendPanel";
import { useCampusExperienceState } from "@/features/map/hooks/useCampusExperienceState";
import { InfrastructureModal } from "@/features/infrastructure/components/InfrastructureModal";
import { RoutePanel } from "@/features/routing/components/RoutePanel";

const CampusMapCanvas = dynamic(
  () => import("@/features/map/components/CampusMapCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-muted/60 text-sm text-muted-foreground">
        <Loader2 className="mr-2 size-4 animate-spin text-primary" />
        Cargando mapa 3D del Campus UAGRM...
      </div>
    ),
  }
);

export function CampusExperience() {
  const s = useCampusExperienceState();

  if (s.loading || !s.dataset) {
    return (
      <main className="flex h-dvh w-screen items-center justify-center bg-background text-sm text-muted-foreground">
        <Loader2 className="mr-2 size-5 animate-spin text-primary" />
        Inicializando capas SIG del Campus UAGRM...
      </main>
    );
  }

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-background">
      <CampusMapCanvas
        dataset={s.dataset} theme={s.theme} is3D={s.is3D} visibility={s.visibility}
        origin={s.origin} destination={s.destination} route={s.route}
        selectedFeature={s.selectedFeature} spatialHighlight={s.spatialHighlight}
        guidance={s.guidance} pickTarget={s.pickTarget} cameraTarget={s.cameraTarget}
        resetNonce={s.resetNonce} onSelectFeature={s.handleSelectFeature}
        onPickCoordinate={s.handlePickCoordinate} onCancelPick={() => s.setPickTarget(null)}
        onClearSpatialHighlight={() => s.setSpatialHighlight(null)}
      />

      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3">
        <div className="flex flex-col items-end gap-2 md:flex-row md:items-start md:justify-between md:gap-3">
          <RoutePanel
            places={s.places} origin={s.origin} defaultOriginLabel={s.defaultOrigin.nombre}
            destination={s.destination} route={s.route} locatingGps={s.locatingGps}
            activeEmergencyKind={s.activeEmergencyKind} rankedEmergencyItems={s.rankedEmergencyItems}
            pickTarget={s.pickTarget} guidance={s.guidance}
            onOriginChange={s.setOrigin} onDestinationChange={s.handleDestinationChange}
            onSwapPlaces={() => { const curOrigin = s.origin ?? s.defaultOrigin; s.setOrigin(s.destination); s.setDestination(curOrigin); }}
            onClearRoute={() => { s.setDestination(null); s.setActiveEmergencyKind(null); s.stopGuidance(); }}
            onLocateUser={s.handleLocateUser}
            onRequestMapPick={s.setPickTarget} onQuickEmergency={s.handleQuickEmergency}
            onSelectRankedPoi={s.handleSelectRankedPoi} onCloseEmergencyList={() => s.setActiveEmergencyKind(null)}
            onStartGps={s.startGpsGuidance} onStartSimulation={s.startSimulatedGuidance}
            onToggleSimulatedDeviation={s.toggleSimulatedDeviation} onStopGuidance={s.stopGuidance}
            onSelectSafetyPoi={s.handleSelectSafetyPoi} onOpenNearby={() => s.setInfraOpen(true)}
          />

          <div className="flex flex-col items-end gap-2">
            <MapFloatingControls
              theme={s.theme} is3D={s.is3D} legendOpen={s.legendOpen}
              onThemeChange={s.setTheme} onToggle3D={() => s.setIs3D((v) => !v)}
              onResetCampusView={() => s.setResetNonce((n) => n + 1)}
              onToggleLegend={() => s.setLegendOpen((v) => !v)}
            />
            {s.legendOpen && (
              <MapLegendPanel visibility={s.visibility} onToggleLayer={s.handleToggleLayer} onClose={() => s.setLegendOpen(false)} />
            )}
          </div>
        </div>

        {s.selectedFeature && (
          <div className="flex justify-end">
            <FeatureDetailCard
              selected={s.selectedFeature} onSetDestination={s.handleFeatureAsDestination}
              onSetOrigin={s.handleFeatureAsOrigin} onClose={() => s.setSelectedFeature(null)}
            />
          </div>
        )}
      </div>

      <InfrastructureModal
        open={s.infraOpen}
        dataset={s.dataset}
        origin={s.origin ?? s.defaultOrigin}
        locatingGps={s.locatingGps}
        onOpenChange={s.setInfraOpen}
        onLocateUser={s.handleLocateUser}
        onInspectFeature={s.handleSelectFeature}
        onRouteToPlace={s.handleRouteToPlace}
      />
    </main>
  );
}
