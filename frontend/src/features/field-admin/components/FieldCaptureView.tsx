"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CoordinateInputCard } from "@/features/field-admin/components/CoordinateInputCard";
import { PoiEditCard } from "@/features/field-admin/components/PoiEditCard";
import { PoiFormCard } from "@/features/field-admin/components/PoiFormCard";
import { RegisteredPoisCard } from "@/features/field-admin/components/RegisteredPoisCard";
import { useFieldCaptureState } from "@/features/field-admin/hooks/useFieldCaptureState";

const FieldMiniMap = dynamic(
  () => import("@/features/field-admin/components/FieldMiniMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center rounded-xl border border-border bg-muted/50 text-xs text-muted-foreground">
        <Loader2 className="mr-2 size-4 animate-spin text-primary" />
        Cargando mapa de campo...
      </div>
    ),
  }
);

interface FieldCaptureViewProps {
  pin: string;
  onLogout: () => void;
}

export function FieldCaptureView({ pin, onLogout }: FieldCaptureViewProps) {
  const s = useFieldCaptureState();

  if (!s.dataset) {
    return (
      <main className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
        <Loader2 className="mr-2 size-4 animate-spin text-primary" />
        Cargando capas de relevamiento...
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-3 p-3 pb-8">
      <header className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs">
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline">
          <ArrowLeft className="size-3.5" />
          Volver al mapa
        </Link>
        <h1 className="text-sm font-bold text-foreground">Captura en campo</h1>
        <Button variant="ghost" size="xs" onClick={onLogout}>
          <LogOut data-icon="inline-start" />
          Salir
        </Button>
      </header>

      <FieldMiniMap
        dataset={s.dataset}
        coordinates={s.coordinates}
        selectedPoiId={s.selectedPoiId}
        allowPickPoi={s.activeTab !== "nuevo"}
        onMovePin={s.setCoordinates}
        onSelectPoi={s.selectPoiForEdit}
      />

      <CoordinateInputCard
        coordinates={s.coordinates}
        locating={s.locating}
        onChangeCoordinates={s.setCoordinates}
        onCaptureGps={s.captureGps}
      />

      <Tabs
        value={s.activeTab}
        onValueChange={(v) => {
          if (v === "nuevo" || v === "editar" || v === "lista") s.setActiveTab(v);
        }}
      >
        <TabsList className="w-full">
          <TabsTrigger value="nuevo">Nuevo punto</TabsTrigger>
          <TabsTrigger value="editar">Editar punto</TabsTrigger>
          <TabsTrigger value="lista">Puntos registrados</TabsTrigger>
        </TabsList>

        <TabsContent value="nuevo" className="pt-2">
          <PoiFormCard pin={pin} coordinates={s.coordinates} onCreated={s.replacePois} />
        </TabsContent>

        <TabsContent value="editar" className="pt-2">
          <PoiEditCard
            pin={pin}
            puntos={s.dataset.puntos}
            selectedPoi={s.selectedPoi}
            coordinates={s.coordinates}
            onSelectPoi={s.selectPoiForEdit}
            onUpdated={s.handlePoiUpdated}
          />
        </TabsContent>

        <TabsContent value="lista" className="pt-2">
          <RegisteredPoisCard pin={pin} puntos={s.dataset.puntos} onEditPoi={s.selectPoiForEdit} onDeleted={s.handlePoiDeleted} />
        </TabsContent>
      </Tabs>
    </main>
  );
}
