"use client";

import { Map as MapIcon, Moon, Satellite } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { MapThemeMode } from "@/types/campus";

interface ThemeModeToggleProps {
  theme: MapThemeMode;
  onThemeChange: (mode: MapThemeMode) => void;
}

export function ThemeModeToggle({
  theme,
  onThemeChange,
}: ThemeModeToggleProps) {
  return (
    <div className="flex items-center gap-1 rounded-xl border border-border/80 bg-card/95 p-1 shadow-md backdrop-blur-md">
      <ToggleGroup
        value={[theme]}
        spacing={1}
        onValueChange={(values) => {
          const next = values[0];
          if (next === "light" || next === "satellite" || next === "dark") {
            onThemeChange(next);
          }
        }}
      >
        <ToggleGroupItem
          value="light"
          size="sm"
          className="gap-1.5 px-2.5 text-xs data-[pressed]:bg-primary data-[pressed]:text-primary-foreground"
        >
          <MapIcon className="size-3.5" />
          <span className="hidden sm:inline">Mapa 3D</span>
        </ToggleGroupItem>
        <ToggleGroupItem
          value="satellite"
          size="sm"
          className="gap-1.5 px-2.5 text-xs data-[pressed]:bg-primary data-[pressed]:text-primary-foreground"
        >
          <Satellite className="size-3.5" />
          <span className="hidden sm:inline">Satélite</span>
        </ToggleGroupItem>
        <ToggleGroupItem
          value="dark"
          size="sm"
          className="gap-1.5 px-2.5 text-xs data-[pressed]:bg-primary data-[pressed]:text-primary-foreground"
        >
          <Moon className="size-3.5" />
          <span className="hidden sm:inline">Oscuro</span>
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}
