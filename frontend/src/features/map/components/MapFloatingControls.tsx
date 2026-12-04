"use client";

import { Box, Compass, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeModeToggle } from "@/features/map/components/ThemeModeToggle";
import type { MapThemeMode } from "@/types/campus";

interface MapFloatingControlsProps {
  theme: MapThemeMode;
  is3D: boolean;
  legendOpen: boolean;
  onThemeChange: (mode: MapThemeMode) => void;
  onToggle3D: () => void;
  onResetCampusView: () => void;
  onToggleLegend: () => void;
}

export function MapFloatingControls({
  theme,
  is3D,
  legendOpen,
  onThemeChange,
  onToggle3D,
  onResetCampusView,
  onToggleLegend,
}: MapFloatingControlsProps) {
  return (
    <div className="pointer-events-auto flex flex-col items-end gap-2">
      <ThemeModeToggle theme={theme} onThemeChange={onThemeChange} />

      <div className="flex items-center gap-1 rounded-xl border border-border/80 bg-card/95 p-1 shadow-md backdrop-blur-md">
        <Button
          type="button"
          variant={is3D ? "secondary" : "ghost"}
          size="xs"
          onClick={onToggle3D}
          className="text-xs"
        >
          <Box data-icon="inline-start" />
          {is3D ? "3D" : "2D"}
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onResetCampusView}
          className="text-xs"
        >
          <Compass data-icon="inline-start" />
          Centrar
        </Button>

        <Button
          type="button"
          variant={legendOpen ? "secondary" : "ghost"}
          size="xs"
          onClick={onToggleLegend}
          className="text-xs"
        >
          <Layers data-icon="inline-start" />
          Capas
        </Button>
      </div>
    </div>
  );
}
