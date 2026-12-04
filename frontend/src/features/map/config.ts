import type {
  BuildingCategory,
  LayerVisibility,
  MapThemeMode,
  PoiCategory,
  PoiType,
} from "@/types/campus";

export const CAMPUS_CENTER: [number, number] = [-63.19453, -17.77629];

export const HOME_VIEW = {
  center: [-63.19453, -17.77629] as [number, number],
  zoom: 16.05,
  pitch: 52,
  bearing: -18,
} as const;

export const MAX_BOUNDS: [[number, number], [number, number]] = [
  [-63.2045, -17.7848],
  [-63.1846, -17.7678],
];

export const MIN_ZOOM = 15.0;
export const MAX_ZOOM = 20;

export const GPS_DEVIATION_THRESHOLD_M = 15;
export const DEFAULT_FLOOR_HEIGHT_M = 3.5;
export const WALKING_SPEED_MPS = 1.25;

export const DEFAULT_LAYER_VISIBILITY: LayerVisibility = {
  edificios: true,
  senderos: true,
  areas: true,
  seguridad: true,
  salud: true,
  acceso: true,
};

export const BUILDING_CATEGORY_LABELS: Record<BuildingCategory, string> = {
  facultad: "Facultad",
  modulo: "Módulo académico",
  administrativo: "Administrativo",
  deportivo: "Deportivo",
  servicio: "Infraestructura",
};

export const POI_TYPE_LABELS: Record<PoiType, string> = {
  EXTINTOR: "Extinguidor",
  CENTRO_MEDICO: "Centro médico",
  BOTIQUIN: "Botiquín",
  ENTRADA: "Entrada",
  SALIDA_EMERGENCIA: "Salida de emergencia",
};

export const POI_TYPE_TO_CATEGORY: Record<PoiType, PoiCategory> = {
  EXTINTOR: "seguridad",
  SALIDA_EMERGENCIA: "seguridad",
  CENTRO_MEDICO: "salud",
  BOTIQUIN: "salud",
  ENTRADA: "acceso",
};

export const POI_TYPE_COLORS: Record<PoiType, string> = {
  EXTINTOR: "#dc2626",
  CENTRO_MEDICO: "#059669",
  BOTIQUIN: "#10b981",
  ENTRADA: "#1d4ed8",
  SALIDA_EMERGENCIA: "#ea580c",
};

export interface ThemePalette {
  tileUrls: string[];
  tileMaxZoom: number;
  attribution: string;
  background: string;
  maskFill: string;
  maskOpacity: number;
  boundaryLine: string;
  buildingByCategory: Record<BuildingCategory, string>;
  buildingSelected: string;
  buildingHighlight: string;
  buildingOpacity: number;
  pathAccessible: string;
  pathStairs: string;
  areaParque: string;
  areaCancha: string;
  areaExplanada: string;
  labelText: string;
  labelHalo: string;
}

export const MAP_THEME_PALETTES: Record<MapThemeMode, ThemePalette> = {
  light: {
    tileUrls: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    ],
    tileMaxZoom: 16,
    attribution: "Esri · OpenStreetMap",
    background: "#f1f5f9",
    maskFill: "#e2e8f0",
    maskOpacity: 0.68,
    boundaryLine: "#1d4ed8",
    buildingByCategory: {
      facultad: "#3b6fd8",
      modulo: "#5282df",
      administrativo: "#254e9c",
      deportivo: "#0f766e",
      servicio: "#64748b",
    },
    buildingSelected: "#1e3a8a",
    buildingHighlight: "#0284c7",
    buildingOpacity: 0.9,
    pathAccessible: "#64748b",
    pathStairs: "#d97706",
    areaParque: "#86efac",
    areaCancha: "#67e8f9",
    areaExplanada: "#cbd5e1",
    labelText: "#0f172a",
    labelHalo: "#ffffff",
  },
  satellite: {
    tileUrls: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    ],
    tileMaxZoom: 19,
    attribution: "Esri World Imagery · Maxar",
    background: "#0f172a",
    maskFill: "#020617",
    maskOpacity: 0.56,
    boundaryLine: "#60a5fa",
    buildingByCategory: {
      facultad: "#60a5fa",
      modulo: "#93c5fd",
      administrativo: "#3b82f6",
      deportivo: "#2dd4bf",
      servicio: "#94a3b8",
    },
    buildingSelected: "#fbbf24",
    buildingHighlight: "#38bdf8",
    buildingOpacity: 0.64,
    pathAccessible: "#e2e8f0",
    pathStairs: "#f59e0b",
    areaParque: "#22c55e",
    areaCancha: "#06b6d4",
    areaExplanada: "#94a3b8",
    labelText: "#f8fafc",
    labelHalo: "#0f172a",
  },
  dark: {
    tileUrls: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    ],
    tileMaxZoom: 16,
    attribution: "Esri Dark Gray · OpenStreetMap",
    background: "#0b1120",
    maskFill: "#020617",
    maskOpacity: 0.72,
    boundaryLine: "#3b82f6",
    buildingByCategory: {
      facultad: "#3b82f6",
      modulo: "#2563eb",
      administrativo: "#1d4ed8",
      deportivo: "#14b8a6",
      servicio: "#475569",
    },
    buildingSelected: "#60a5fa",
    buildingHighlight: "#38bdf8",
    buildingOpacity: 0.85,
    pathAccessible: "#64748b",
    pathStairs: "#f59e0b",
    areaParque: "#15803d",
    areaCancha: "#0e7490",
    areaExplanada: "#334155",
    labelText: "#f1f5f9",
    labelHalo: "#0f172a",
  },
};

export function isWithinCampusBounds(coords: [number, number]): boolean {
  const [lng, lat] = coords;
  return (
    lng >= MAX_BOUNDS[0][0] &&
    lng <= MAX_BOUNDS[1][0] &&
    lat >= MAX_BOUNDS[0][1] &&
    lat <= MAX_BOUNDS[1][1]
  );
}

export interface LayerLegendItem {
  key: keyof LayerVisibility;
  label: string;
  detail: string;
  swatchColor: string;
  shape: "square" | "line" | "dot";
}

export const LAYER_LEGEND_ITEMS: LayerLegendItem[] = [
  { key: "edificios", label: "Edificios 3D", detail: "Facultades y módulos", swatchColor: "#3b6fd8", shape: "square" },
  { key: "senderos", label: "Red peatonal", detail: "Accesible y gradas", swatchColor: "#64748b", shape: "line" },
  { key: "areas", label: "Áreas verdes y canchas", detail: "Parques y explanadas", swatchColor: "#22c55e", shape: "square" },
  { key: "seguridad", label: "Seguridad", detail: "Extinguidores y salidas", swatchColor: POI_TYPE_COLORS.EXTINTOR, shape: "dot" },
  { key: "salud", label: "Salud", detail: "Centros médicos y botiquines", swatchColor: POI_TYPE_COLORS.CENTRO_MEDICO, shape: "dot" },
  { key: "acceso", label: "Accesos", detail: "Entradas peatonales", swatchColor: POI_TYPE_COLORS.ENTRADA, shape: "dot" },
];
