"use client";

import { useState } from "react";
import { MousePointerClick } from "lucide-react";
import { CampusHeader } from "@/features/routing/components/CampusHeader";
import { EmergencyQuickBar, type EmergencyTargetKind } from "@/features/routing/components/EmergencyQuickBar";
import { EmergencyRankingList } from "@/features/routing/components/EmergencyRankingList";
import { OriginSelectorRow } from "@/features/routing/components/OriginSelectorRow";
import { PlaceSearchInput } from "@/features/routing/components/PlaceSearchInput";
import { RouteSummaryCard } from "@/features/routing/components/RouteSummaryCard";
import { SafetyAlongRouteList } from "@/features/routing/components/SafetyAlongRouteList";
import type { RankedPoiItem } from "@/features/routing/lib/spatial-queries";
import type { ActiveGuidanceState, MapPickTarget, PoiFeature, RouteResult, SearchablePlace } from "@/types/campus";

interface RoutePanelProps {
  places: SearchablePlace[];
  origin: SearchablePlace | null;
  defaultOriginLabel: string;
  destination: SearchablePlace | null;
  route: RouteResult | null;
  locatingGps: boolean;
  activeEmergencyKind: EmergencyTargetKind | null;
  rankedEmergencyItems: RankedPoiItem[];
  pickTarget: MapPickTarget;
  guidance: ActiveGuidanceState;
  onOriginChange: (place: SearchablePlace | null) => void;
  onDestinationChange: (place: SearchablePlace | null) => void;
  onSwapPlaces: () => void;
  onClearRoute: () => void;
  onLocateUser: () => void;
  onRequestMapPick: (target: MapPickTarget) => void;
  onQuickEmergency: (kind: EmergencyTargetKind) => void;
  onSelectRankedPoi: (item: RankedPoiItem) => void;
  onCloseEmergencyList: () => void;
  onStartGps: () => void;
  onStartSimulation: () => void;
  onToggleSimulatedDeviation: () => void;
  onStopGuidance: () => void;
  onSelectSafetyPoi: (poi: PoiFeature) => void;
  onOpenNearby: () => void;
}

export function RoutePanel(p: RoutePanelProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside className="pointer-events-auto flex max-h-[58dvh] w-full flex-col rounded-2xl border border-border/85 bg-card/95 shadow-xl backdrop-blur-md md:max-h-[calc(100dvh-1.5rem)] md:w-[365px]">
      <CampusHeader collapsed={collapsed} onToggleCollapse={() => setCollapsed((v) => !v)} onOpenNearby={p.onOpenNearby} />

      <div className={`${collapsed ? "hidden md:flex" : "flex"} flex-col gap-2.5 overflow-y-auto p-3`}>
        <PlaceSearchInput
          label="Destino"
          placeholder="¿A dónde vas? Ej. Módulo 234, FICCT..."
          places={p.places}
          value={p.destination}
          pickingActive={p.pickTarget === "destination"}
          onSelect={p.onDestinationChange}
          onRequestMapPick={() => p.onRequestMapPick(p.pickTarget === "destination" ? null : "destination")}
        />

        <OriginSelectorRow
          places={p.places}
          origin={p.origin}
          defaultOriginLabel={p.defaultOriginLabel}
          locatingGps={p.locatingGps}
          pickingOrigin={p.pickTarget === "origin"}
          onOriginChange={p.onOriginChange}
          onLocateUser={p.onLocateUser}
          onRequestMapPick={() => p.onRequestMapPick(p.pickTarget === "origin" ? null : "origin")}
        />

        <EmergencyQuickBar disabled={p.places.length === 0} activeKind={p.activeEmergencyKind} onQuickRoute={p.onQuickEmergency} />

        {!p.route && !p.activeEmergencyKind && (
          <p className="flex items-center gap-1.5 px-0.5 text-[11px] text-muted-foreground">
            <MousePointerClick className="size-3.5 shrink-0 text-primary" />
            <span>Tocá cualquier edificio en el mapa 3D para ir directo.</span>
          </p>
        )}

        <RouteSummaryCard
          route={p.route}
          guidance={p.guidance}
          onSwapPlaces={p.onSwapPlaces}
          onClearRoute={p.onClearRoute}
          onStartGps={p.onStartGps}
          onStartSimulation={p.onStartSimulation}
          onToggleSimulatedDeviation={p.onToggleSimulatedDeviation}
          onStopGuidance={p.onStopGuidance}
        />

        {p.activeEmergencyKind && (
          <EmergencyRankingList
            kind={p.activeEmergencyKind}
            items={p.rankedEmergencyItems}
            activeDestinationId={p.destination?.id ?? null}
            onSelect={p.onSelectRankedPoi}
            onClose={p.onCloseEmergencyList}
          />
        )}

        {p.route?.found && !p.activeEmergencyKind && (
          <SafetyAlongRouteList safetyPoints={p.route.safetyPoints} onSelectPoi={p.onSelectSafetyPoi} />
        )}
      </div>
    </aside>
  );
}
