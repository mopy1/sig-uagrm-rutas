"use client";

import type { ComponentType } from "react";
import {
  BriefcaseMedical,
  DoorOpen,
  Flame,
  LogIn,
  Stethoscope,
} from "lucide-react";
import type { PoiType } from "@/types/campus";

interface PoiTypeSelectorProps {
  value: PoiType;
  onChange: (type: PoiType) => void;
}

const POI_OPTIONS: Array<{
  type: PoiType;
  label: string;
  icon: ComponentType<{ className?: string }>;
}> = [
  { type: "EXTINTOR", label: "Extinguidor", icon: Flame },
  { type: "CENTRO_MEDICO", label: "Centro médico", icon: Stethoscope },
  { type: "BOTIQUIN", label: "Botiquín", icon: BriefcaseMedical },
  { type: "SALIDA_EMERGENCIA", label: "Salida", icon: DoorOpen },
  { type: "ENTRADA", label: "Entrada", icon: LogIn },
];

export function PoiTypeSelector({ value, onChange }: PoiTypeSelectorProps) {
  return (
    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
      {POI_OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = value === opt.type;
        return (
          <button
            key={opt.type}
            type="button"
            onClick={() => onChange(opt.type)}
            className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-medium transition-colors ${
              active
                ? "border-primary bg-accent text-primary shadow-xs"
                : "border-border bg-background text-muted-foreground hover:bg-muted"
            }`}
          >
            <Icon className="size-4" />
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
