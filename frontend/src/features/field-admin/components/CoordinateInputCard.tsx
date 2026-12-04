"use client";

import { useState } from "react";
import { Check, Loader2, LocateFixed, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  parseGoogleMapsCoordinates,
  parseLatLngPair,
} from "@/features/field-admin/lib/parse-coordinates";

interface CoordinateInputCardProps {
  coordinates: [number, number];
  locating: boolean;
  onChangeCoordinates: (coords: [number, number]) => void;
  onCaptureGps: () => void;
}

export function CoordinateInputCard({
  coordinates,
  locating,
  onChangeCoordinates,
  onCaptureGps,
}: CoordinateInputCardProps) {
  const defaultLat = coordinates[1].toFixed(6);
  const defaultLng = coordinates[0].toFixed(6);
  const coordKey = `${defaultLat},${defaultLng}`;
  const [googleDraft, setGoogleDraft] = useState<{ key: string; text: string } | null>(null);
  const [draft, setDraft] = useState<{ key: string; lat: string; lng: string } | null>(null);
  const googleText = googleDraft?.key === coordKey ? googleDraft.text : "";
  const latInput = draft?.key === coordKey ? draft.lat : defaultLat;
  const lngInput = draft?.key === coordKey ? draft.lng : defaultLng;

  const applyResult = (res: ReturnType<typeof parseGoogleMapsCoordinates>) => {
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setDraft(null);
    setGoogleDraft(null);
    onChangeCoordinates(res.coords);
    toast.success("Coordenadas ubicadas en el mapa.");
  };

  const applyGoogle = (raw: string) => applyResult(parseGoogleMapsCoordinates(raw));
  const applyPair = () => applyResult(parseLatLngPair(latInput, lngInput));

  const onEnter = (ev: React.KeyboardEvent, action: () => void) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      action();
    }
  };

  return (
    <section className="space-y-2 rounded-xl border border-border bg-card p-2.5 shadow-xs">
      <div className="flex gap-1.5">
        <Input
          value={googleText}
          onChange={(e) => setGoogleDraft({ key: coordKey, text: e.target.value })}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData("text").trim();
            if (!pasted) return;
            e.preventDefault();
            setGoogleDraft({ key: coordKey, text: pasted });
            applyGoogle(pasted);
          }}
          onKeyDown={(e) => onEnter(e, () => applyGoogle(googleText))}
          placeholder="Pegar de Google Maps: -17.77629, -63.19453"
          aria-label="Coordenadas de Google Maps"
          className="font-metric text-xs"
        />
        <Button type="button" size="sm" onClick={() => applyGoogle(googleText)}>
          <MapPin data-icon="inline-start" />
          Ubicar
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-[1fr_1fr_auto_auto]">
        <Input
          value={latInput}
          onChange={(e) => setDraft({ key: coordKey, lat: e.target.value, lng: lngInput })}
          onKeyDown={(e) => onEnter(e, applyPair)}
          placeholder="Latitud"
          aria-label="Latitud"
          className="font-metric text-xs"
        />
        <Input
          value={lngInput}
          onChange={(e) => setDraft({ key: coordKey, lat: latInput, lng: e.target.value })}
          onKeyDown={(e) => onEnter(e, applyPair)}
          placeholder="Longitud"
          aria-label="Longitud"
          className="font-metric text-xs"
        />
        <Button type="button" variant="outline" size="sm" onClick={applyPair}>
          <Check data-icon="inline-start" />
          Aplicar
        </Button>
        <Button type="button" size="sm" onClick={onCaptureGps} disabled={locating}>
          {locating ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <LocateFixed data-icon="inline-start" />}
          Mi GPS
        </Button>
      </div>
    </section>
  );
}
