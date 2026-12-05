import { Camera, Map } from "@maplibre/maplibre-react-native";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import { Keyboard, StyleSheet, View } from "react-native";

import {
  CAMPUS_CENTER,
  HOME_VIEW,
  MAX_BOUNDS_FLAT,
  MAX_ZOOM,
  MIN_ZOOM,
  type LngLat,
  type PoiFeature,
} from "@sig-uagrm/core";

import { puntosInteres, senderos } from "../assets/data";
import { AdminControls } from "../src/features/admin/components/AdminControls";
import { PinModal } from "../src/features/admin/components/PinModal";
import { PoiFormModal } from "../src/features/admin/components/PoiFormModal";
import { useAdminAuth } from "../src/features/admin/context/AdminAuthContext";
import { usePoiAdminScreen } from "../src/features/admin/hooks/usePoiAdminScreen";
import { CampusMapLayers } from "../src/features/map/components/CampusMapLayers";
import { FeatureDetailSheet } from "../src/features/map/components/FeatureDetailSheet";
import { LocationButton } from "../src/features/map/components/LocationButton";
import { MapTopPanel } from "../src/features/map/components/MapTopPanel";
import { RouteSummaryPanel } from "../src/features/map/components/RouteSummaryPanel";
import { useCampusMapSelection } from "../src/features/map/hooks/useCampusMapSelection";
import { useCampusPois } from "../src/features/map/hooks/useCampusPois";
import { useRouting } from "../src/features/map/hooks/useRouting";
import { useUserLocation } from "../src/features/map/hooks/useUserLocation";
import { MAP_STYLE } from "../src/features/map/lib/map-style";

export default function IndexScreen() {
  const { pin, isAuthenticated, authenticate, logout } = useAdminAuth();
  const pois = useCampusPois(puntosInteres);
  const map = useCampusMapSelection(pois.puntos);
  const user = useUserLocation();
  const [destination, setDestination] = useState<PoiFeature | null>(null);
  const [collapseSignal, setCollapseSignal] = useState(0);

  const origin = user.position ?? CAMPUS_CENTER;
  const { route } = useRouting({
    paths: senderos,
    pois: pois.puntos,
    origin,
    destination,
  });

  const { flyTo, handleClose } = map;
  const { loading, locate } = user;

  const getDefaultCoordinates = useCallback(
    (): LngLat => user.position ?? CAMPUS_CENTER,
    [user.position],
  );

  const handleAfterMutation = useCallback(() => {
    handleClose();
    setDestination(null);
  }, [handleClose]);

  const admin = usePoiAdminScreen({
    pin,
    authenticate,
    onChanged: pois.setPuntos,
    getDefaultCoordinates,
    onAfterMutation: handleAfterMutation,
  });

  const handleTraceRoute = useCallback(
    (poi: PoiFeature) => {
      setDestination(poi);
      handleClose();
    },
    [handleClose],
  );

  const handleClearRoute = useCallback(() => setDestination(null), []);

  const handleLocate = useCallback(async () => {
    const coordinates = await locate();
    if (coordinates) flyTo(coordinates, 17.5);
  }, [flyTo, locate]);

  const handleMapPress = useCallback(() => {
    Keyboard.dismiss();
    setCollapseSignal((value) => value + 1);
    map.handleMapPress();
  }, [map.handleMapPress]);

  const hasRoute = Boolean(route);
  const adminHidden = Boolean(map.selected) || hasRoute;

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <Map
        mapStyle={MAP_STYLE}
        style={styles.map}
        logo={false}
        onPress={handleMapPress}
      >
        <Camera
          ref={map.cameraRef}
          initialViewState={{
            center: CAMPUS_CENTER,
            zoom: HOME_VIEW.zoom,
            pitch: 0,
            bearing: 0,
          }}
          minZoom={MIN_ZOOM}
          maxZoom={MAX_ZOOM}
          maxBounds={MAX_BOUNDS_FLAT}
        />

        <CampusMapLayers
          onBuildingPress={map.handleBuildingPress}
          onPoiPress={map.handlePoiPress}
          routeGeoJson={route?.found ? route.routeGeoJson : null}
          userLocation={user.position}
          puntos={pois.puntos}
        />
      </Map>

      <MapTopPanel
        query={map.query}
        onChangeQuery={map.setQuery}
        results={map.results}
        onSubmit={map.handleSubmit}
        onSelect={map.handleSelectPlace}
        hasSelection={Boolean(map.selected)}
        collapseSignal={collapseSignal}
      />

      {map.selected ? (
        <FeatureDetailSheet
          selected={map.selected}
          onClose={map.handleClose}
          onTraceRoute={handleTraceRoute}
          isAdmin={isAuthenticated}
          onEditPoi={admin.openEdit}
          onDeletePoi={admin.deletePoi}
        />
      ) : route ? (
        <RouteSummaryPanel route={route} onClear={handleClearRoute} />
      ) : null}

      <LocationButton onPress={handleLocate} loading={loading} />

      <AdminControls
        isAuthenticated={isAuthenticated}
        hidden={adminHidden}
        onAuthenticate={admin.openPin}
        onAddPoi={admin.openCreate}
        onLogout={logout}
      />

      <PinModal
        visible={admin.pinModalVisible}
        onClose={admin.closePin}
        onVerified={admin.handleVerified}
      />

      <PoiFormModal
        visible={admin.form.visible}
        mode={admin.form.mode}
        initialPoi={admin.form.poi}
        defaultCoordinates={admin.form.defaultCoordinates}
        saving={admin.saving}
        error={admin.error}
        onClose={admin.closeForm}
        onSubmit={admin.submitDraft}
        captureGps={locate}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
  },
  map: {
    flex: 1,
  },
});
