"use client";

import { Layers, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { LAYER_LEGEND_ITEMS, POI_TYPE_COLORS } from "@/features/map/config";
import type { LayerKey, LayerVisibility } from "@/types/campus";

interface MapLegendPanelProps {
  visibility: LayerVisibility;
  onToggleLayer: (key: LayerKey, checked: boolean) => void;
  onClose: () => void;
}

const POI_FOOTER_REFS: ReadonlyArray<{ label: string; color: string }> = [
  { label: "Extinguidor", color: POI_TYPE_COLORS.EXTINTOR },
  { label: "Centro médico", color: POI_TYPE_COLORS.CENTRO_MEDICO },
  { label: "Salida", color: POI_TYPE_COLORS.SALIDA_EMERGENCIA },
  { label: "Entrada", color: POI_TYPE_COLORS.ENTRADA },
];

export function MapLegendPanel({ visibility, onToggleLayer, onClose }: MapLegendPanelProps) {
  return (
    <div className="pointer-events-auto w-68 max-w-[calc(100vw-1.5rem)] rounded-xl border border-border/80 bg-card/95 p-3 shadow-lg backdrop-blur-md">
      <div className="mb-2.5 flex items-center justify-between border-b border-border/70 pb-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <Layers className="size-3.5 text-primary" />
          <span>Leyenda y capas SIG</span>
        </div>
        <Button variant="ghost" size="icon-xs" onClick={onClose} aria-label="Cerrar leyenda">
          <X />
        </Button>
      </div>

      <div className="space-y-1.5">
        {LAYER_LEGEND_ITEMS.map((row) => (
          <label
            key={row.key}
            className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-muted/70"
          >
            <div className="flex min-w-0 items-center gap-2">
              {row.shape === "line" ? (
                <span className="h-1 w-4 shrink-0 rounded-full" style={{ backgroundColor: row.swatchColor }} />
              ) : (
                <span
                  className={
                    row.shape === "dot"
                      ? "size-3 shrink-0 rounded-full ring-2 ring-white shadow-xs"
                      : "size-3 shrink-0 rounded-[3px]"
                  }
                  style={{ backgroundColor: row.swatchColor }}
                />
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-foreground">{row.label}</p>
                <p className="truncate text-[11px] text-muted-foreground">{row.detail}</p>
              </div>
            </div>
            <Switch
              size="sm"
              checked={visibility[row.key]}
              onCheckedChange={(checked) => onToggleLayer(row.key, checked)}
            />
          </label>
        ))}
      </div>

      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-border/70 pt-2 text-[11px] text-muted-foreground">
        {POI_FOOTER_REFS.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}
