"use client";

import { Compass } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NearbyPlacesTab } from "@/features/infrastructure/components/NearbyPlacesTab";
import type {
  CampusDataset,
  SearchablePlace,
  SelectedFeature,
} from "@/types/campus";

interface InfrastructureModalProps {
  open: boolean;
  dataset: CampusDataset;
  origin: SearchablePlace | null;
  locatingGps: boolean;
  onOpenChange: (open: boolean) => void;
  onLocateUser: () => void;
  onInspectFeature: (feature: SelectedFeature) => void;
  onRouteToPlace: (place: SearchablePlace, feature?: SelectedFeature) => void;
}

export function InfrastructureModal({
  open,
  dataset,
  origin,
  locatingGps,
  onOpenChange,
  onLocateUser,
  onInspectFeature,
  onRouteToPlace,
}: InfrastructureModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[86dvh] w-full max-w-[calc(100vw-1rem)] flex-col gap-0 overflow-hidden p-0 max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:max-w-full max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-t-2xl max-sm:rounded-b-none sm:max-w-lg">
        <DialogHeader className="shrink-0 border-b border-border/70 px-4 pt-4 pr-11 pb-3">
          <DialogTitle className="flex items-center gap-2 text-sm font-bold sm:text-base">
            <Compass className="size-4 shrink-0 text-primary" />
            <span className="truncate">Lugares cerca de vos</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            Ordenados del más cercano al más lejano. Tocá «Ir» para trazar el camino.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-3.5 pt-3 pb-4">
          <NearbyPlacesTab
            dataset={dataset}
            origin={origin}
            locatingGps={locatingGps}
            onLocateUser={onLocateUser}
            onInspectFeature={(feature) => {
              onInspectFeature(feature);
              onOpenChange(false);
            }}
            onRouteToPlace={(place, feature) => {
              onRouteToPlace(place, feature);
              onOpenChange(false);
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
