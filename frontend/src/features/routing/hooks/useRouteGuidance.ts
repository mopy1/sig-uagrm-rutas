"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  along,
  length as turfLength,
  lineString,
  nearestPointOnLine,
  point,
  pointToLineDistance,
} from "@turf/turf";
import { GPS_DEVIATION_THRESHOLD_M } from "@/features/map/config";
import type { ActiveGuidanceState, RouteResult } from "@/types/campus";

const INITIAL_GUIDANCE: ActiveGuidanceState = {
  status: "idle",
  userPosition: null,
  accuracyM: null,
  distanceToRouteM: 0,
  remainingDistanceM: 0,
  progressRatio: 0,
  isDeviated: false,
  deviationSimulated: false,
  error: null,
};

function playDeviationBeep(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(520, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.34);
    setTimeout(() => {
      void ctx.close();
    }, 450);
  } catch {
    // El navegador bloqueó audio sin gesto previo
  }
}

export function useRouteGuidance(route: RouteResult | null) {
  const [guidance, setGuidance] =
    useState<ActiveGuidanceState>(INITIAL_GUIDANCE);

  const watchIdRef = useRef<number | null>(null);
  const simTimerRef = useRef<number | null>(null);
  const simProgressRef = useRef<number>(0);
  const simOffsetRef = useRef<boolean>(false);
  const lastAlertAtRef = useRef<number>(0);

  const stopGuidance = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== "undefined") {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (simTimerRef.current !== null) {
      window.clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
    simOffsetRef.current = false;
    simProgressRef.current = 0;
    setGuidance(INITIAL_GUIDANCE);
  }, []);

  const evaluatePosition = useCallback(
    (
      coords: [number, number],
      status: "gps" | "simulated",
      accuracyM: number | null,
      deviationSimulated: boolean
    ) => {
      if (!route || route.routeCoordinates.length < 2) return;
      const routeLine = lineString(route.routeCoordinates);
      const totalM = Math.max(1, turfLength(routeLine, { units: "meters" }));
      const userPt = point(coords);
      const distToRoute = pointToLineDistance(userPt, routeLine, {
        units: "meters",
      });
      const snapped = nearestPointOnLine(routeLine, userPt, {
        units: "meters",
      });
      const traveledM =
        typeof snapped.properties.location === "number"
          ? snapped.properties.location
          : 0;
      const remainingM = Math.max(0, Math.round(totalM - traveledM));
      const progressRatio = Math.min(1, Math.max(0, traveledM / totalM));
      const isDeviated = distToRoute > GPS_DEVIATION_THRESHOLD_M;

      if (isDeviated) {
        const now = Date.now();
        if (now - lastAlertAtRef.current > 4500) {
          lastAlertAtRef.current = now;
          playDeviationBeep();
        }
      }

      setGuidance({
        status,
        userPosition: coords,
        accuracyM,
        distanceToRouteM: Math.round(distToRoute * 10) / 10,
        remainingDistanceM: remainingM,
        progressRatio,
        isDeviated,
        deviationSimulated,
        error: null,
      });
    },
    [route]
  );

  const startGpsGuidance = useCallback(() => {
    if (!route || !route.found) return;
    stopGuidance();
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGuidance({
        ...INITIAL_GUIDANCE,
        error: "Este navegador no soporta geolocalización GPS.",
      });
      return;
    }

    setGuidance((prev) => ({
      ...prev,
      status: "gps",
      remainingDistanceM: route.distanceM,
      error: null,
    }));

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const coords: [number, number] = [
          pos.coords.longitude,
          pos.coords.latitude,
        ];
        evaluatePosition(coords, "gps", Math.round(pos.coords.accuracy), false);
      },
      (err) => {
        setGuidance((prev) => ({
          ...prev,
          error:
            err.code === err.PERMISSION_DENIED
              ? "Permiso de ubicación denegado. Puedes probar el modo de simulación."
              : "No se pudo obtener señal GPS estable en este momento.",
        }));
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );
  }, [route, stopGuidance, evaluatePosition]);

  const startSimulatedGuidance = useCallback(() => {
    if (!route || !route.found || route.routeCoordinates.length < 2) return;
    stopGuidance();

    const routeLine = lineString(route.routeCoordinates);
    const totalM = Math.max(10, turfLength(routeLine, { units: "meters" }));
    simProgressRef.current = 0;
    simOffsetRef.current = false;

    const tick = () => {
      const distAlongM = Math.min(totalM, simProgressRef.current);
      const basePt = along(routeLine, distAlongM, { units: "meters" });
      let lng = basePt.geometry.coordinates[0];
      let lat = basePt.geometry.coordinates[1];

      if (simOffsetRef.current) {
        // Desvío simulado de ~24 m al noreste para demostrar la alerta > 15 m
        lng += 0.00018;
        lat += 0.00015;
      }

      evaluatePosition([lng, lat], "simulated", 4, simOffsetRef.current);

      if (simProgressRef.current >= totalM) {
        if (simTimerRef.current !== null) {
          window.clearInterval(simTimerRef.current);
          simTimerRef.current = null;
        }
        return;
      }

      simProgressRef.current = Math.min(
        totalM,
        simProgressRef.current + Math.max(2.5, totalM / 65)
      );
    };

    tick();
    simTimerRef.current = window.setInterval(tick, 450);
  }, [route, stopGuidance, evaluatePosition]);

  const toggleSimulatedDeviation = useCallback(() => {
    if (guidance.status !== "simulated") return;
    simOffsetRef.current = !simOffsetRef.current;
    if (!route || route.routeCoordinates.length < 2) return;
    const routeLine = lineString(route.routeCoordinates);
    const totalM = Math.max(10, turfLength(routeLine, { units: "meters" }));
    const basePt = along(
      routeLine,
      Math.min(totalM, simProgressRef.current),
      { units: "meters" }
    );
    const lng =
      basePt.geometry.coordinates[0] + (simOffsetRef.current ? 0.00018 : 0);
    const lat =
      basePt.geometry.coordinates[1] + (simOffsetRef.current ? 0.00015 : 0);
    evaluatePosition([lng, lat], "simulated", 4, simOffsetRef.current);
  }, [guidance.status, route, evaluatePosition]);

  useEffect(() => {
    stopGuidance();
  }, [route?.origin.id, route?.destination.id, route?.soloAccesible, stopGuidance]);

  useEffect(() => () => stopGuidance(), [stopGuidance]);

  return {
    guidance,
    startGpsGuidance,
    startSimulatedGuidance,
    toggleSimulatedDeviation,
    stopGuidance,
  };
}
