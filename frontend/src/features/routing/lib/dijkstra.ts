import { lineString, nearestPointOnLine, point, pointToLineDistance } from "@turf/turf";
import type { Feature, FeatureCollection, LineString } from "geojson";
import { WALKING_SPEED_MPS } from "@/features/map/config";
import type {
  NearbySafetyPoint,
  PathsFeatureCollection,
  PoisFeatureCollection,
  RouteResult,
  SearchablePlace,
} from "@/types/campus";

interface GraphEdge {
  to: number;
  weight: number;
}

export interface WalkingGraph {
  coords: [number, number][];
  adj: GraphEdge[][];
  mainComponent: Set<number>;
}

const EARTH_RADIUS_M = 6_371_000;
const SNAP_SCALE = 50_000; // ~2.1 m precision at Santa Cruz latitude
const DENSIFY_STEP_M = 16;
const STITCH_RADIUS_M = 7.5;
const GRID_CELL_DEG = 0.00009; // ~9.5 m

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0.5) return "En tu posición";
  if (meters >= 1000) {
    const km = (meters / 1000).toFixed(2).replace(/\.?0+$/, "");
    return `${km} km`;
  }
  return `${Math.max(1, Math.round(meters))} m`;
}

export function haversineMeters(
  a: [number, number],
  b: [number, number]
): number {
  const toRad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * toRad;
  const dLng = (b[0] - a[0]) * toRad;
  const lat1 = a[1] * toRad;
  const lat2 = b[1] * toRad;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

function snapKey(lng: number, lat: number): string {
  return `${Math.round(lng * SNAP_SCALE)},${Math.round(lat * SNAP_SCALE)}`;
}

class MinHeap {
  private data: Array<{ node: number; dist: number }> = [];

  get size(): number {
    return this.data.length;
  }

  push(node: number, dist: number): void {
    this.data.push({ node, dist });
    let idx = this.data.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.data[parent].dist <= this.data[idx].dist) break;
      [this.data[parent], this.data[idx]] = [this.data[idx], this.data[parent]];
      idx = parent;
    }
  }

  pop(): { node: number; dist: number } | undefined {
    const top = this.data[0];
    const last = this.data.pop();
    if (this.data.length > 0 && last) {
      this.data[0] = last;
      let idx = 0;
      const len = this.data.length;
      while (true) {
        const left = idx * 2 + 1;
        const right = left + 1;
        let smallest = idx;
        if (left < len && this.data[left].dist < this.data[smallest].dist) {
          smallest = left;
        }
        if (right < len && this.data[right].dist < this.data[smallest].dist) {
          smallest = right;
        }
        if (smallest === idx) break;
        [this.data[idx], this.data[smallest]] = [
          this.data[smallest],
          this.data[idx],
        ];
        idx = smallest;
      }
    }
    return top;
  }
}

const graphCache = new WeakMap<
  PathsFeatureCollection,
  { all?: WalkingGraph; accessible?: WalkingGraph }
>();

export function buildWalkingGraph(
  paths: PathsFeatureCollection,
  soloAccesible: boolean
): WalkingGraph {
  const existing = graphCache.get(paths);
  if (soloAccesible && existing?.accessible) return existing.accessible;
  if (!soloAccesible && existing?.all) return existing.all;

  const keyToId = new Map<string, number>();
  const coords: [number, number][] = [];
  const adj: GraphEdge[][] = [];

  const getOrAddNode = (lng: number, lat: number): number => {
    const key = snapKey(lng, lat);
    const found = keyToId.get(key);
    if (found !== undefined) return found;
    const id = coords.length;
    keyToId.set(key, id);
    coords.push([lng, lat]);
    adj.push([]);
    return id;
  };

  const addUndirectedEdge = (u: number, v: number, weight: number): void => {
    if (u === v || weight <= 0) return;
    const edgeU = adj[u].find((e) => e.to === v);
    if (edgeU) {
      if (weight < edgeU.weight) {
        edgeU.weight = weight;
        const edgeV = adj[v].find((e) => e.to === u);
        if (edgeV) edgeV.weight = weight;
      }
      return;
    }
    adj[u].push({ to: v, weight });
    adj[v].push({ to: u, weight });
  };

  for (const feature of paths.features) {
    if (soloAccesible && feature.properties.accesible === false) continue;
    const raw = feature.geometry?.coordinates;
    if (!raw || raw.length < 2) continue;

    for (let i = 0; i < raw.length - 1; i++) {
      const a: [number, number] = [raw[i][0], raw[i][1]];
      const b: [number, number] = [raw[i + 1][0], raw[i + 1][1]];
      const segDist = haversineMeters(a, b);
      if (segDist < 0.2) continue;

      const steps = Math.max(1, Math.ceil(segDist / DENSIFY_STEP_M));
      let prevId = getOrAddNode(a[0], a[1]);
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const lng = a[0] + (b[0] - a[0]) * t;
        const lat = a[1] + (b[1] - a[1]) * t;
        const nextId = getOrAddNode(lng, lat);
        const d = haversineMeters(coords[prevId], coords[nextId]);
        addUndirectedEdge(prevId, nextId, Math.max(0.5, d));
        prevId = nextId;
      }
    }
  }

  // Conectar nodos cercanos dentro de STITCH_RADIUS_M mediante grilla espacial
  const grid = new Map<string, number[]>();
  for (let i = 0; i < coords.length; i++) {
    const gx = Math.floor(coords[i][0] / GRID_CELL_DEG);
    const gy = Math.floor(coords[i][1] / GRID_CELL_DEG);
    const cellKey = `${gx}:${gy}`;
    const bucket = grid.get(cellKey);
    if (bucket) bucket.push(i);
    else grid.set(cellKey, [i]);
  }

  for (let i = 0; i < coords.length; i++) {
    const gx = Math.floor(coords[i][0] / GRID_CELL_DEG);
    const gy = Math.floor(coords[i][1] / GRID_CELL_DEG);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const neighbors = grid.get(`${gx + dx}:${gy + dy}`);
        if (!neighbors) continue;
        for (const j of neighbors) {
          if (j <= i) continue;
          const dist = haversineMeters(coords[i], coords[j]);
          if (dist <= STITCH_RADIUS_M) {
            addUndirectedEdge(i, j, Math.max(0.5, dist));
          }
        }
      }
    }
  }

  // Identificar el componente conectado principal para garantizar conectividad real
  const visited = new Uint8Array(coords.length);
  let mainComponent = new Set<number>();

  for (let i = 0; i < coords.length; i++) {
    if (visited[i]) continue;
    const comp = new Set<number>();
    const queue = [i];
    visited[i] = 1;
    while (queue.length > 0) {
      const curr = queue.pop()!;
      comp.add(curr);
      for (const edge of adj[curr]) {
        if (!visited[edge.to]) {
          visited[edge.to] = 1;
          queue.push(edge.to);
        }
      }
    }
    if (comp.size > mainComponent.size) {
      mainComponent = comp;
    }
  }

  const graph: WalkingGraph = { coords, adj, mainComponent };
  const entry = existing ?? {};
  if (soloAccesible) entry.accessible = graph;
  else entry.all = graph;
  graphCache.set(paths, entry);
  return graph;
}

function findNearestNode(
  graph: WalkingGraph,
  target: [number, number],
  restrictToMain: boolean
): { nodeId: number; distM: number } | null {
  let bestId = -1;
  let bestDist = Infinity;

  for (let i = 0; i < graph.coords.length; i++) {
    if (restrictToMain && !graph.mainComponent.has(i)) continue;
    const d = haversineMeters(target, graph.coords[i]);
    if (d < bestDist) {
      bestDist = d;
      bestId = i;
    }
  }

  return bestId >= 0 ? { nodeId: bestId, distM: bestDist } : null;
}

function runDijkstra(
  graph: WalkingGraph,
  startId: number,
  endId: number
): { nodeIds: number[]; distanceM: number } | null {
  const n = graph.coords.length;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const heap = new MinHeap();

  dist[startId] = 0;
  heap.push(startId, 0);

  while (heap.size > 0) {
    const item = heap.pop();
    if (!item) break;
    const { node, dist: currentDist } = item;
    if (currentDist > dist[node]) continue;
    if (node === endId) break;

    for (const edge of graph.adj[node]) {
      const nextDist = currentDist + edge.weight;
      if (nextDist < dist[edge.to]) {
        dist[edge.to] = nextDist;
        prev[edge.to] = node;
        heap.push(edge.to, nextDist);
      }
    }
  }

  if (!Number.isFinite(dist[endId])) return null;

  const nodeIds: number[] = [];
  let cursor = endId;
  while (cursor !== -1) {
    nodeIds.push(cursor);
    cursor = prev[cursor];
  }
  nodeIds.reverse();
  return { nodeIds, distanceM: dist[endId] };
}

export function createOriginDistanceResolver(
  paths: PathsFeatureCollection,
  originCoords: [number, number]
): (targetCoords: [number, number]) => number {
  const graph = buildWalkingGraph(paths, false);
  if (graph.coords.length === 0) {
    return (target) => Math.round(haversineMeters(originCoords, target) * 1.2);
  }

  const startSnap = findNearestNode(graph, originCoords, true);
  if (!startSnap) {
    return (target) => Math.round(haversineMeters(originCoords, target) * 1.2);
  }

  const n = graph.coords.length;
  const dist = new Float64Array(n).fill(Infinity);
  const heap = new MinHeap();
  dist[startSnap.nodeId] = 0;
  heap.push(startSnap.nodeId, 0);

  while (heap.size > 0) {
    const item = heap.pop();
    if (!item) break;
    if (item.dist > dist[item.node]) continue;
    for (const edge of graph.adj[item.node]) {
      const next = item.dist + edge.weight;
      if (next < dist[edge.to]) {
        dist[edge.to] = next;
        heap.push(edge.to, next);
      }
    }
  }

  return (targetCoords: [number, number]) => {
    const straight = haversineMeters(originCoords, targetCoords);
    if (straight < 1) return 0;
    const endSnap = findNearestNode(graph, targetCoords, true);
    if (!endSnap || !Number.isFinite(dist[endSnap.nodeId])) {
      return Math.round(straight * 1.25);
    }
    return Math.round(startSnap.distM + dist[endSnap.nodeId] + endSnap.distM);
  };
}

export function findSafetyPointsAlongRoute(
  routeCoordinates: [number, number][],
  pois: PoisFeatureCollection,
  radiusM: number
): NearbySafetyPoint[] {
  if (routeCoordinates.length < 2) return [];
  const routeLine = lineString(routeCoordinates);
  const results: NearbySafetyPoint[] = [];

  for (const poi of pois.features) {
    const cat = poi.properties.categoria;
    if (cat !== "seguridad" && cat !== "salud") continue;
    const pt = point(poi.geometry.coordinates);
    const distM = pointToLineDistance(pt, routeLine, { units: "meters" });
    if (distM <= radiusM) {
      const snapped = nearestPointOnLine(routeLine, pt, { units: "meters" });
      const alongM =
        typeof snapped.properties.location === "number"
          ? snapped.properties.location
          : 0;
      const effectiveDistanceM = Math.max(
        alongM,
        haversineMeters(routeCoordinates[0], [
          poi.geometry.coordinates[0],
          poi.geometry.coordinates[1],
        ])
      );
      results.push({
        poi,
        distanceToRouteM: Math.round(distM * 10) / 10,
        alongRouteM: Math.round(effectiveDistanceM),
      });
    }
  }

  results.sort((a, b) => {
    if (a.alongRouteM !== b.alongRouteM) {
      return a.alongRouteM - b.alongRouteM;
    }
    return a.distanceToRouteM - b.distanceToRouteM;
  });

  return results;
}

export function calculateCampusRoute(params: {
  origin: SearchablePlace;
  destination: SearchablePlace;
  paths: PathsFeatureCollection;
  pois: PoisFeatureCollection;
  soloAccesible: boolean;
  safetyRadiusM: number;
}): RouteResult {
  const { origin, destination, paths, pois, soloAccesible, safetyRadiusM } =
    params;
  const emptyCollection: FeatureCollection<LineString> = {
    type: "FeatureCollection",
    features: [],
  };

  const graph = buildWalkingGraph(paths, soloAccesible);
  if (graph.coords.length === 0) {
    return {
      found: false,
      reason: "No hay segmentos peatonales disponibles en la capa de senderos.",
      origin,
      destination,
      soloAccesible,
      safetyRadiusM,
      distanceM: 0,
      durationMin: 0,
      routeCoordinates: [],
      routeGeoJson: emptyCollection,
      connectorGeoJson: emptyCollection,
      safetyPoints: [],
    };
  }

  let startSnap = findNearestNode(graph, origin.coordinates, false);
  let endSnap = findNearestNode(graph, destination.coordinates, false);
  let shortest =
    startSnap && endSnap
      ? runDijkstra(graph, startSnap.nodeId, endSnap.nodeId)
      : null;

  if (!shortest) {
    startSnap = findNearestNode(graph, origin.coordinates, true);
    endSnap = findNearestNode(graph, destination.coordinates, true);
    shortest =
      startSnap && endSnap
        ? runDijkstra(graph, startSnap.nodeId, endSnap.nodeId)
        : null;
  }

  if (!shortest || !startSnap || !endSnap) {
    return {
      found: false,
      reason: soloAccesible
        ? "No se encontró una ruta continua evitando gradas entre estos puntos."
        : "No se encontró conexión peatonal entre origen y destino.",
      origin,
      destination,
      soloAccesible,
      safetyRadiusM,
      distanceM: 0,
      durationMin: 0,
      routeCoordinates: [],
      routeGeoJson: emptyCollection,
      connectorGeoJson: emptyCollection,
      safetyPoints: [],
    };
  }

  const graphCoords: [number, number][] = shortest.nodeIds.map(
    (id) => graph.coords[id]
  );

  const connectorFeatures: Feature<LineString>[] = [];
  if (startSnap.distM > 1.5) {
    connectorFeatures.push({
      type: "Feature",
      properties: { kind: "origin_connector" },
      geometry: {
        type: "LineString",
        coordinates: [origin.coordinates, graphCoords[0]],
      },
    });
  }
  if (endSnap.distM > 1.5) {
    connectorFeatures.push({
      type: "Feature",
      properties: { kind: "destination_connector" },
      geometry: {
        type: "LineString",
        coordinates: [
          graphCoords[graphCoords.length - 1],
          destination.coordinates,
        ],
      },
    });
  }

  const routeCoords: [number, number][] =
    graphCoords.length >= 2
      ? graphCoords
      : [origin.coordinates, destination.coordinates];

  const fullPathForGuidance: [number, number][] = [
    origin.coordinates,
    ...graphCoords,
    destination.coordinates,
  ];

  const totalDistanceM = Math.round(
    shortest.distanceM + startSnap.distM + endSnap.distM
  );
  const durationMin = Math.max(
    1,
    Math.round((totalDistanceM / WALKING_SPEED_MPS / 60) * 10) / 10
  );

  const routeGeoJson: FeatureCollection<LineString> = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {
          distanceM: totalDistanceM,
          soloAccesible,
        },
        geometry: {
          type: "LineString",
          coordinates: routeCoords,
        },
      },
    ],
  };

  const safetyPoints = findSafetyPointsAlongRoute(
    fullPathForGuidance,
    pois,
    safetyRadiusM
  );

  return {
    found: true,
    origin,
    destination,
    soloAccesible,
    safetyRadiusM,
    distanceM: totalDistanceM,
    durationMin,
    routeCoordinates: fullPathForGuidance,
    routeGeoJson,
    connectorGeoJson: {
      type: "FeatureCollection",
      features: connectorFeatures,
    },
    safetyPoints,
  };
}
