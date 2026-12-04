"use client";

import { DoorOpen, Flame, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";

export type EmergencyTargetKind = "extintor" | "medico" | "salida";

interface EmergencyQuickBarProps {
  disabled?: boolean;
  activeKind?: EmergencyTargetKind | null;
  onQuickRoute: (kind: EmergencyTargetKind) => void;
}

export function EmergencyQuickBar({ disabled = false, activeKind = null, onQuickRoute }: EmergencyQuickBarProps) {
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-medium text-muted-foreground">
        Emergencia rápida (ver lista por cercanía)
      </p>
      <div className="grid grid-cols-3 gap-1.5">
        <Button
          type="button"
          variant={activeKind === "extintor" ? "secondary" : "outline"}
          size="sm"
          disabled={disabled}
          onClick={() => onQuickRoute("extintor")}
          className={`h-8 justify-center px-2 text-xs ${
            activeKind === "extintor"
              ? "border border-red-300 bg-red-50 text-red-700"
              : "hover:border-red-300 hover:bg-red-50/70 hover:text-red-700"
          }`}
        >
          <Flame data-icon="inline-start" className="text-red-600" />
          Extinguidor
        </Button>

        <Button
          type="button"
          variant={activeKind === "medico" ? "secondary" : "outline"}
          size="sm"
          disabled={disabled}
          onClick={() => onQuickRoute("medico")}
          className={`h-8 justify-center px-2 text-xs ${
            activeKind === "medico"
              ? "border border-emerald-300 bg-emerald-50 text-emerald-700"
              : "hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-700"
          }`}
        >
          <Stethoscope data-icon="inline-start" className="text-emerald-600" />
          Médico
        </Button>

        <Button
          type="button"
          variant={activeKind === "salida" ? "secondary" : "outline"}
          size="sm"
          disabled={disabled}
          onClick={() => onQuickRoute("salida")}
          className={`h-8 justify-center px-2 text-xs ${
            activeKind === "salida"
              ? "border border-orange-300 bg-orange-50 text-orange-700"
              : "hover:border-orange-300 hover:bg-orange-50/70 hover:text-orange-700"
          }`}
        >
          <DoorOpen data-icon="inline-start" className="text-orange-600" />
          Salida
        </Button>
      </div>
    </div>
  );
}
