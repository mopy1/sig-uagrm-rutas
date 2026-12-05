import { useCallback, useState } from "react";

import type {
  LngLat,
  PoisFeatureCollection,
  PoiFeature,
} from "@sig-uagrm/core";

import type { PoiDraft, PoiFormMode } from "../types";
import { usePoiAdmin } from "./usePoiAdmin";

interface PoiFormState {
  visible: boolean;
  mode: PoiFormMode;
  poi: PoiFeature | null;
  defaultCoordinates: LngLat;
}

interface UsePoiAdminScreenParams {
  pin: string | null;
  authenticate: (pin: string) => void;
  onChanged: (puntos: PoisFeatureCollection) => void;
  getDefaultCoordinates: () => LngLat;
  onAfterMutation?: () => void;
}

/**
 * Orquesta el flujo de administración en la pantalla del mapa: modal de PIN,
 * formulario de alta/edición y mutaciones contra `/api/campo`.
 */
export function usePoiAdminScreen({
  pin,
  authenticate,
  onChanged,
  getDefaultCoordinates,
  onAfterMutation,
}: UsePoiAdminScreenParams) {
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [form, setForm] = useState<PoiFormState>({
    visible: false,
    mode: "create",
    poi: null,
    defaultCoordinates: getDefaultCoordinates(),
  });

  const { create, update, remove, saving, error, clearError } = usePoiAdmin({
    pin,
    onChanged,
  });

  const openPin = useCallback(() => setPinModalVisible(true), []);
  const closePin = useCallback(() => setPinModalVisible(false), []);

  const handleVerified = useCallback(
    (value: string) => {
      authenticate(value);
      setPinModalVisible(false);
    },
    [authenticate],
  );

  const openCreate = useCallback(() => {
    clearError();
    setForm({
      visible: true,
      mode: "create",
      poi: null,
      defaultCoordinates: getDefaultCoordinates(),
    });
  }, [clearError, getDefaultCoordinates]);

  const openEdit = useCallback(
    (poi: PoiFeature) => {
      clearError();
      setForm({
        visible: true,
        mode: "edit",
        poi,
        defaultCoordinates: [
          poi.geometry.coordinates[0],
          poi.geometry.coordinates[1],
        ],
      });
    },
    [clearError],
  );

  const closeForm = useCallback(() => {
    setForm((previous) => ({ ...previous, visible: false }));
    clearError();
  }, [clearError]);

  const submitDraft = useCallback(
    async (draft: PoiDraft) => {
      const patch = {
        tipo: draft.tipo,
        nombre: draft.tipo === "EXTINTOR" ? "Extinguidor" : draft.nombre,
        coordinates: draft.coordinates,
        accesible: draft.accesible,
        foto_url: draft.fotoUri,
      };

      const saved =
        form.mode === "edit" && form.poi
          ? await update(form.poi.properties.id, patch)
          : await create(patch);

      if (saved) {
        setForm((previous) => ({ ...previous, visible: false }));
        onAfterMutation?.();
      }
    },
    [form.mode, form.poi, create, update, onAfterMutation],
  );

  const deletePoi = useCallback(
    async (poi: PoiFeature) => {
      const deleted = await remove(poi.properties.id);
      if (deleted) onAfterMutation?.();
    },
    [remove, onAfterMutation],
  );

  return {
    pinModalVisible,
    openPin,
    closePin,
    handleVerified,
    form,
    openCreate,
    openEdit,
    closeForm,
    submitDraft,
    deletePoi,
    saving,
    error,
  };
}
