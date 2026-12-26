"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { motion } from "motion/react";
import {
  Activity,
  Globe2,
  Pause,
  Play,
  Radio,
  Zap,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type GlobeRegionCode = "SFO" | "NYC" | "LON" | "FRA" | "SIN" | "TYO";

export interface GlobeRegion {
  code: GlobeRegionCode;
  name: string;
  lat: number;
  lon: number;
  rttMs: number;
  throughputGbps: number;
  activeConns: number;
  status: "optimal" | "elevated";
}

export interface GlobeArcRoute {
  id: string;
  from: GlobeRegionCode;
  to: GlobeRegionCode;
  rttMs: number;
  throughputGbps: number;
}

export interface ProArcGlobeTelemetryProps {
  title?: string;
  regions?: GlobeRegion[];
  routes?: GlobeArcRoute[];
  selectedRegion?: GlobeRegionCode;
  defaultSelectedRegion?: GlobeRegionCode;
  onSelectRegion?: (code: GlobeRegionCode) => void;
  autoSpin?: boolean;
  defaultAutoSpin?: boolean;
  onAutoSpinChange?: (enabled: boolean) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const DEFAULT_GLOBE_REGIONS: GlobeRegion[] = [
  { code: "SFO", name: "San Francisco · US-W", lat: 37.77, lon: -122.42, rttMs: 14, throughputGbps: 84.2, activeConns: 148200, status: "optimal" },
  { code: "NYC", name: "New York · US-E", lat: 40.71, lon: -74.01, rttMs: 19, throughputGbps: 112.6, activeConns: 219400, status: "optimal" },
  { code: "LON", name: "London · EU-W", lat: 51.51, lon: -0.13, rttMs: 22, throughputGbps: 96.4, activeConns: 184900, status: "optimal" },
  { code: "FRA", name: "Frankfurt · EU-C", lat: 50.11, lon: 8.68, rttMs: 26, throughputGbps: 78.8, activeConns: 152100, status: "elevated" },
  { code: "SIN", name: "Singapore · AP-SE", lat: 1.35, lon: 103.82, rttMs: 31, throughputGbps: 68.5, activeConns: 131600, status: "optimal" },
  { code: "TYO", name: "Tokyo · AP-NE", lat: 35.68, lon: 139.69, rttMs: 24, throughputGbps: 91.3, activeConns: 169800, status: "optimal" },
];

export const DEFAULT_GLOBE_ROUTES: GlobeArcRoute[] = [
  { id: "sfo-nyc", from: "SFO", to: "NYC", rttMs: 62, throughputGbps: 44.2 },
  { id: "nyc-lon", from: "NYC", to: "LON", rttMs: 74, throughputGbps: 58.6 },
  { id: "lon-fra", from: "LON", to: "FRA", rttMs: 13, throughputGbps: 52.1 },
  { id: "fra-sin", from: "FRA", to: "SIN", rttMs: 156, throughputGbps: 31.4 },
  { id: "sin-tyo", from: "SIN", to: "TYO", rttMs: 68, throughputGbps: 39.8 },
  { id: "tyo-sfo", from: "TYO", to: "SFO", rttMs: 104, throughputGbps: 47.5 },
  { id: "sfo-lon", from: "SFO", to: "LON", rttMs: 132, throughputGbps: 28.9 },
  { id: "nyc-fra", from: "NYC", to: "FRA", rttMs: 88, throughputGbps: 36.2 },
  { id: "lon-sin", from: "LON", to: "SIN", rttMs: 164, throughputGbps: 24.7 },
];

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

const DEG2RAD = Math.PI / 180;

function latLonToVec3(latDeg: number, lonDeg: number): Vec3 {
  const lat = latDeg * DEG2RAD;
  const lon = lonDeg * DEG2RAD;
  const cosLat = Math.cos(lat);
  return {
    x: cosLat * Math.sin(lon),
    y: Math.sin(lat),
    z: cosLat * Math.cos(lon),
  };
}

function rotatePoint(v: Vec3, yaw: number, pitch: number): Vec3 {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = v.x * cy + v.z * sy;
  const z1 = -v.x * sy + v.z * cy;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y2 = v.y * cp - z1 * sp;
  const z2 = v.y * sp + z1 * cp;
  return { x: x1, y: y2, z: z2 };
}

function slerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
  const omega = Math.acos(dot);
  if (omega < 0.001) {
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
    };
  }
  const sinO = Math.sin(omega);
  const s0 = Math.sin((1 - t) * omega) / sinO;
  const s1 = Math.sin(t * omega) / sinO;
  return {
    x: a.x * s0 + b.x * s1,
    y: a.y * s0 + b.y * s1,
    z: a.z * s0 + b.z * s1,
  };
}

// Compact deterministic continent blobs (lat, lon, rxLat, ryLon) for crisp dot-matrix landmass
const LAND_PATCHES: ReadonlyArray<[number, number, number, number]> = [
  // North America
  [48, -108, 17, 26],
  [36, -98, 13, 21],
  [24, -102, 8, 9],
  [61, -142, 8, 18],
  [70, -42, 9, 14], // Greenland
  // South America
  [-5, -62, 14, 15],
  [-22, -58, 15, 11],
  [-42, -68, 12, 6],
  // Europe
  [51, 10, 10, 16],
  [61, 18, 9, 14],
  [42, -3, 6, 8],
  // Africa
  [18, 12, 16, 22],
  [-5, 24, 15, 14],
  [-24, 24, 11, 9],
  // Asia & Eurasia
  [58, 78, 15, 42],
  [42, 88, 16, 36],
  [30, 110, 13, 18],
  [21, 78, 12, 10], // India
  [24, 46, 10, 11], // Arabia
  [12, 104, 11, 10], // SE Asia
  [36, 138, 6, 6], // Japan
  [-2, 116, 6, 14], // Indonesia
  // Australia
  [-25, 134, 11, 18],
];

function isLandLatLon(lat: number, lon: number): boolean {
  for (let i = 0; i < LAND_PATCHES.length; i++) {
    const [clat, clon, rlat, rlon] = LAND_PATCHES[i];
    const dlat = (lat - clat) / rlat;
    const dlon = (lon - clon) / rlon;
    if (dlat * dlat + dlon * dlon <= 1) return true;
  }
  return false;
}

interface GlobeDot {
  v: Vec3;
  isLand: boolean;
}

function buildGlobeDots(): GlobeDot[] {
  const dots: GlobeDot[] = [];
  const total = 960;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < total; i++) {
    const y = 1 - (i / (total - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;
    const lat = Math.asin(y) / DEG2RAD;
    const lon = Math.atan2(x, z) / DEG2RAD;
    const isLand = isLandLatLon(lat, lon);
    // Keep all land dots + sparse ocean graticule sample for lightweight 60fps depth
    if (isLand || i % 3 === 0) {
      dots.push({ v: { x, y, z }, isLand });
    }
  }
  return dots;
}

const STATIC_GLOBE_DOTS: GlobeDot[] = buildGlobeDots();

function targetAnglesForRegion(region: GlobeRegion): { yaw: number; pitch: number } {
  return {
    yaw: -region.lon * DEG2RAD,
    pitch: Math.max(-0.95, Math.min(0.95, region.lat * DEG2RAD * 0.65)),
  };
}

function normalizeAngleDelta(target: number, current: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function ProArcGlobeTelemetry({
  title = "Global Edge Arc Telemetry",
  regions = DEFAULT_GLOBE_REGIONS,
  routes = DEFAULT_GLOBE_ROUTES,
  selectedRegion,
  defaultSelectedRegion = "LON",
  onSelectRegion,
  autoSpin,
  defaultAutoSpin = true,
  onAutoSpinChange,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProArcGlobeTelemetryProps) {
  const uid = useId();
  const { snappy, reduced } = useProMotion();

  const shellRef = useRef<HTMLDivElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isInView = useInViewActive(shellRef, "120px");

  const [activeCode, setActiveCode] = useControllable<GlobeRegionCode>(
    selectedRegion,
    defaultSelectedRegion,
    onSelectRegion,
  );
  const [spinEnabled, setSpinEnabled] = useControllable<boolean>(
    autoSpin,
    defaultAutoSpin,
    onAutoSpinChange,
  );

  const [isDragging, setIsDragging] = useState(false);

  const regionByCode = useMemo(() => {
    const map = new Map<GlobeRegionCode, GlobeRegion>();
    for (const r of regions) map.set(r.code, r);
    return map;
  }, [regions]);

  const regionVectors = useMemo(
    () =>
      regions.map((r) => ({
        region: r,
        vec: latLonToVec3(r.lat, r.lon),
      })),
    [regions],
  );

  const initialRegion =
    regionByCode.get(defaultSelectedRegion) ?? regions[0] ?? DEFAULT_GLOBE_REGIONS[0];

  // Camera & inertia state stored in ref for zero-re-render 60fps loop
  const rotRef = useRef({
    yaw: targetAnglesForRegion(initialRegion).yaw,
    pitch: targetAnglesForRegion(initialRegion).pitch,
    velYaw: 0,
    velPitch: 0,
    targetYaw: null as number | null,
    targetPitch: null as number | null,
  });

  const dragRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  const projectedPinsRef = useRef<
    Array<{ code: GlobeRegionCode; sx: number; sy: number; z: number }>
  >([]);

  const activeCodeRef = useRef(activeCode);
  const spinEnabledRef = useRef(spinEnabled);
  const routesRef = useRef(routes);
  const regionVectorsRef = useRef(regionVectors);
  const redrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    activeCodeRef.current = activeCode;
    const reg = regionByCode.get(activeCode);
    if (reg) {
      const target = targetAnglesForRegion(reg);
      if (reduced) {
        rotRef.current.yaw = target.yaw;
        rotRef.current.pitch = target.pitch;
        rotRef.current.targetYaw = null;
        rotRef.current.targetPitch = null;
      } else {
        rotRef.current.targetYaw = target.yaw;
        rotRef.current.targetPitch = target.pitch;
        rotRef.current.velYaw = 0;
        rotRef.current.velPitch = 0;
      }
    }
    redrawRef.current?.();
  }, [activeCode, reduced, regionByCode]);

  useEffect(() => {
    spinEnabledRef.current = spinEnabled;
  }, [spinEnabled]);

  useEffect(() => {
    routesRef.current = routes;
    regionVectorsRef.current = regionVectors;
    redrawRef.current?.();
  }, [regionVectors, routes]);

  // 60fps HiDPI HTML5 Canvas Orthographic 3D Globe
  useEffect(() => {
    if (state !== "ready") return;
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = Math.max(180, wrap.clientWidth || 320);
    let height = Math.max(140, wrap.clientHeight || 200);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = Math.max(180, wrap.clientWidth || 320);
      height = Math.max(140, wrap.clientHeight || 200);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let isLight =
      document.documentElement.getAttribute("data-theme") === "light";

    const draw = (elapsed: number, dt: number, animate: boolean) => {
      const rot = rotRef.current;
      const drag = dragRef.current;

      if (animate && !drag.active) {
        if (rot.targetYaw !== null && rot.targetPitch !== null) {
          const dyaw = normalizeAngleDelta(rot.targetYaw, rot.yaw);
          const dpitch = rot.targetPitch - rot.pitch;
          const ease = Math.min(1, dt * 6.2);
          rot.yaw += dyaw * ease;
          rot.pitch += dpitch * ease;
          if (Math.abs(dyaw) < 0.008 && Math.abs(dpitch) < 0.008) {
            rot.targetYaw = null;
            rot.targetPitch = null;
          }
        } else {
          // Apply pointer angular velocity inertia
          const decay = Math.pow(0.92, dt * 60);
          rot.yaw += rot.velYaw * dt;
          rot.pitch = Math.max(
            -1.05,
            Math.min(1.05, rot.pitch + rot.velPitch * dt),
          );
          rot.velYaw *= decay;
          rot.velPitch *= decay;

          // Gentle idle auto-spin once inertia settles
          if (
            spinEnabledRef.current &&
            Math.abs(rot.velYaw) < 0.08 &&
            Math.abs(rot.velPitch) < 0.08
          ) {
            rot.yaw += 0.16 * dt;
          }
        }
      }

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.52;
      const radius = Math.max(52, Math.min(width, height) * 0.41);

      // Subtle atmospheric aura behind globe
      const halo = ctx.createRadialGradient(
        cx,
        cy,
        radius * 0.72,
        cx,
        cy,
        radius * 1.24,
      );
      halo.addColorStop(
        0,
        isLight ? "rgba(247, 80, 1, 0.08)" : "rgba(247, 80, 1, 0.14)",
      );
      halo.addColorStop(
        0.55,
        isLight ? "rgba(14, 165, 233, 0.05)" : "rgba(14, 165, 233, 0.08)",
      );
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.24, 0, Math.PI * 2);
      ctx.fill();

      // Base sphere fill with subtle specular shading
      const sphereGrad = ctx.createRadialGradient(
        cx - radius * 0.32,
        cy - radius * 0.34,
        radius * 0.12,
        cx,
        cy,
        radius,
      );
      if (isLight) {
        sphereGrad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
        sphereGrad.addColorStop(0.75, "rgba(241, 241, 245, 0.94)");
        sphereGrad.addColorStop(1, "rgba(222, 224, 232, 0.92)");
      } else {
        sphereGrad.addColorStop(0, "rgba(28, 28, 34, 0.95)");
        sphereGrad.addColorStop(0.72, "rgba(13, 13, 17, 0.96)");
        sphereGrad.addColorStop(1, "rgba(6, 6, 8, 0.98)");
      }
      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Subtle latitude / equator graticule ring
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();

      ctx.strokeStyle = isLight
        ? "rgba(9, 9, 11, 0.08)"
        : "rgba(255, 255, 255, 0.07)";
      ctx.lineWidth = 0.85;
      const eqLatitudes = [-30, 0, 30];
      for (const latDeg of eqLatitudes) {
        ctx.beginPath();
        let started = false;
        for (let lonDeg = -180; lonDeg <= 180; lonDeg += 10) {
          const rp = rotatePoint(latLonToVec3(latDeg, lonDeg), rot.yaw, rot.pitch);
          if (rp.z > -0.05) {
            const sx = cx + rp.x * radius;
            const sy = cy - rp.y * radius;
            if (!started) {
              ctx.moveTo(sx, sy);
              started = true;
            } else {
              ctx.lineTo(sx, sy);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }

      // 3D Dot-Matrix Land & Ocean Points
      for (let i = 0; i < STATIC_GLOBE_DOTS.length; i++) {
        const dot = STATIC_GLOBE_DOTS[i];
        const rp = rotatePoint(dot.v, rot.yaw, rot.pitch);
        const sx = cx + rp.x * radius;
        const sy = cy - rp.y * radius;

        if (rp.z >= 0) {
          const depth = 0.32 + rp.z * 0.68;
          if (dot.isLand) {
            const dotR = (0.95 + rp.z * 0.72) * (radius / 92);
            ctx.fillStyle = isLight
              ? `rgba(24, 24, 30, ${(0.28 + rp.z * 0.56).toFixed(2)})`
              : `rgba(228, 228, 236, ${(0.22 + rp.z * 0.62).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, Math.max(0.85, dotR), 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = isLight
              ? `rgba(9, 9, 11, ${(depth * 0.12).toFixed(2)})`
              : `rgba(255, 255, 255, ${(depth * 0.1).toFixed(2)})`;
            ctx.fillRect(sx - 0.5, sy - 0.5, 1, 1);
          }
        } else if (dot.isLand && rp.z > -0.42) {
          // Subtle translucent back-hemisphere silhouette
          ctx.fillStyle = isLight
            ? "rgba(9, 9, 11, 0.06)"
            : "rgba(255, 255, 255, 0.055)";
          ctx.fillRect(sx - 0.55, sy - 0.55, 1.1, 1.1);
        }
      }
      ctx.restore();

      // Crisp sphere horizon rim
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = isLight
        ? "rgba(9, 9, 11, 0.16)"
        : "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 1.15;
      ctx.stroke();

      // Precompute rotated region coordinates
      const vecMap = new Map<GlobeRegionCode, Vec3>();
      const screenPins: Array<{
        code: GlobeRegionCode;
        sx: number;
        sy: number;
        z: number;
      }> = [];
      for (const item of regionVectorsRef.current) {
        vecMap.set(item.region.code, item.vec);
        const rp = rotatePoint(item.vec, rot.yaw, rot.pitch);
        screenPins.push({
          code: item.region.code,
          sx: cx + rp.x * radius,
          sy: cy - rp.y * radius,
          z: rp.z,
        });
      }
      projectedPinsRef.current = screenPins;

      // 3D Great-Circle SLERP Arcs + Glowing Traffic Pulses
      const curSelected = activeCodeRef.current;
      const curRoutes = routesRef.current;
      const segments = 32;

      for (let rIdx = 0; rIdx < curRoutes.length; rIdx++) {
        const route = curRoutes[rIdx];
        const vA = vecMap.get(route.from);
        const vB = vecMap.get(route.to);
        if (!vA || !vB) continue;

        const isIncident =
          route.from === curSelected || route.to === curSelected;
        const dotAB = Math.max(-1, Math.min(1, vA.x * vB.x + vA.y * vB.y + vA.z * vB.z));
        const angularDist = Math.acos(dotAB);
        const peakAlt = 0.12 + (angularDist / Math.PI) * 0.24;

        // Draw arc spline segments (only visible portions not occluded by sphere)
        ctx.beginPath();
        let penDown = false;
        const pts: Array<{ sx: number; sy: number; visible: boolean }> = [];

        for (let s = 0; s <= segments; s++) {
          const t = s / segments;
          const unit = slerpVec3(vA, vB, t);
          const alt = 1 + peakAlt * Math.sin(Math.PI * t);
          const elevated = { x: unit.x * alt, y: unit.y * alt, z: unit.z * alt };
          const rp = rotatePoint(elevated, rot.yaw, rot.pitch);
          const rad2D = Math.hypot(rp.x, rp.y);
          // Visible if in front hemisphere OR elevated cleanly past sphere limb
          const visible = rp.z > 0 || rad2D > 1.0;
          const sx = cx + rp.x * radius;
          const sy = cy - rp.y * radius;
          pts.push({ sx, sy, visible });

          if (visible) {
            if (!penDown) {
              ctx.moveTo(sx, sy);
              penDown = true;
            } else {
              ctx.lineTo(sx, sy);
            }
          } else {
            penDown = false;
          }
        }

        ctx.strokeStyle = isIncident
          ? isLight
            ? "rgba(247, 80, 1, 0.84)"
            : "rgba(247, 80, 1, 0.92)"
          : isLight
            ? "rgba(14, 165, 233, 0.34)"
            : "rgba(56, 189, 248, 0.32)";
        ctx.lineWidth = isIncident ? 1.8 : 1.05;
        ctx.stroke();

        // Animated glowing traffic pulses along great circle
        if (!reduced) {
          const pulseCount = isIncident ? 2 : 1;
          const speed = 0.26 + (route.throughputGbps / 120) * 0.22;
          for (let p = 0; p < pulseCount; p++) {
            const headT = (elapsed * speed + rIdx * 0.21 + p * 0.5) % 1;
            const tailSteps = isIncident ? 6 : 4;
            for (let k = tailSteps; k >= 0; k--) {
              const sampleT = Math.max(0, headT - k * 0.018);
              const idx = Math.min(segments, Math.round(sampleT * segments));
              const pt = pts[idx];
              if (!pt || !pt.visible) continue;
              const fade = 1 - k / (tailSteps + 1);
              ctx.beginPath();
              ctx.arc(
                pt.sx,
                pt.sy,
                (isIncident ? 2.5 : 1.7) * (0.45 + fade * 0.55),
                0,
                Math.PI * 2,
              );
              ctx.fillStyle = isIncident
                ? k === 0
                  ? "#ffffff"
                  : `rgba(247, 80, 1, ${(fade * 0.9).toFixed(2)})`
                : `rgba(56, 189, 248, ${(fade * 0.72).toFixed(2)})`;
              ctx.fill();
            }
          }
        }
      }

      // Draw Region Beacons & Callout Labels
      for (const pin of screenPins) {
        if (pin.z < -0.08) continue;
        const isSel = pin.code === curSelected;
        const alpha = Math.min(1, Math.max(0.25, (pin.z + 0.08) / 0.5));

        // Pulsing beacon ring
        if (isSel) {
          const pulse = reduced ? 1 : 0.7 + 0.55 * ((elapsed * 1.4) % 1);
          const pulseAlpha = reduced ? 0.55 : Math.max(0, 1 - ((elapsed * 1.4) % 1));
          ctx.beginPath();
          ctx.arc(pin.sx, pin.sy, 4.5 + pulse * 7, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(247, 80, 1, ${(pulseAlpha * 0.8).toFixed(2)})`;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        // Core pin dot
        ctx.beginPath();
        ctx.arc(pin.sx, pin.sy, isSel ? 4.2 : 3.0, 0, Math.PI * 2);
        ctx.fillStyle = isSel
          ? "#f75001"
          : isLight
            ? `rgba(14, 165, 233, ${alpha.toFixed(2)})`
            : `rgba(56, 189, 248, ${alpha.toFixed(2)})`;
        ctx.fill();
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = isLight ? "#ffffff" : "#09090b";
        ctx.stroke();

        // Crisp 3-letter region code tag
        ctx.font = `${isSel ? "700" : "600"} 9.5px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.textAlign = "left";
        ctx.fillStyle = isSel
          ? isLight
            ? "#c23d00"
            : "#ff8c52"
          : isLight
            ? `rgba(9, 9, 11, ${(alpha * 0.85).toFixed(2)})`
            : `rgba(250, 250, 252, ${(alpha * 0.88).toFixed(2)})`;
        ctx.fillText(pin.code, pin.sx + 6.5, pin.sy + 3);
      }
    };

    const ro = new ResizeObserver(() => {
      resize();
      draw(0, 1 / 60, false);
    });
    ro.observe(wrap);

    const themeObs = new MutationObserver(() => {
      isLight = document.documentElement.getAttribute("data-theme") === "light";
      draw(0, 1 / 60, false);
    });
    themeObs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    if (reduced || !isInView) {
      redrawRef.current = () => draw(0, 1 / 60, false);
      draw(0, 1 / 60, false);
      return () => {
        redrawRef.current = null;
        ro.disconnect();
        themeObs.disconnect();
      };
    }

    redrawRef.current = null;
    let rafId = 0;
    let last = performance.now();
    const start = last;

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      draw((now - start) / 1000, dt, true);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      themeObs.disconnect();
    };
  }, [isInView, reduced, state]);

  // Pointer drag-to-rotate + angular velocity inertia + click-to-select pin
  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLCanvasElement>) => {
      if (disabled) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      rotRef.current.targetYaw = null;
      rotRef.current.targetPitch = null;
      rotRef.current.velYaw = 0;
      rotRef.current.velPitch = 0;
      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        moved: false,
      };
      setIsDragging(true);
    },
    [disabled],
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      if (!drag.active || drag.pointerId !== e.pointerId) return;
      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 3) {
        drag.moved = true;
      }

      const sensitivity = 0.0085;
      rotRef.current.yaw += dx * sensitivity;
      rotRef.current.pitch = Math.max(
        -1.05,
        Math.min(1.05, rotRef.current.pitch + dy * sensitivity),
      );
      rotRef.current.velYaw = dx * sensitivity * 24;
      rotRef.current.velPitch = dy * sensitivity * 24;

      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      if (reduced) redrawRef.current?.();
    },
    [reduced],
  );

  const handlePointerUp = useCallback(
    (e: PointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      if (!drag.active || drag.pointerId !== e.pointerId) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }

      // If click (not drag), check hit on any visible region pin
      if (!drag.moved) {
        const rect = e.currentTarget.getBoundingClientRect();
        const lx = e.clientX - rect.left;
        const ly = e.clientY - rect.top;
        let hitCode: GlobeRegionCode | null = null;
        let bestDist = 20;
        for (const pin of projectedPinsRef.current) {
          if (pin.z < -0.05) continue;
          const d = Math.hypot(lx - pin.sx, ly - pin.sy);
          if (d < bestDist) {
            bestDist = d;
            hitCode = pin.code;
          }
        }
        if (hitCode) setActiveCode(hitCode);
      }

      drag.active = false;
      drag.pointerId = -1;
      setIsDragging(false);
    },
    [setActiveCode],
  );

  const handleCanvasKeyDown = useCallback(
    (e: KeyboardEvent<HTMLCanvasElement>) => {
      if (disabled) return;
      const step = 0.22;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        rotRef.current.targetYaw = null;
        rotRef.current.yaw -= step;
        redrawRef.current?.();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        rotRef.current.targetYaw = null;
        rotRef.current.yaw += step;
        redrawRef.current?.();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        rotRef.current.targetPitch = null;
        rotRef.current.pitch = Math.max(-1.05, rotRef.current.pitch - step * 0.7);
        redrawRef.current?.();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        rotRef.current.targetPitch = null;
        rotRef.current.pitch = Math.min(1.05, rotRef.current.pitch + step * 0.7);
        redrawRef.current?.();
      }
    },
    [disabled],
  );

  if (state !== "ready" || regions.length === 0) {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state === "ready" ? "empty" : state}
          title={
            state === "loading"
              ? "Projecting global edge mesh…"
              : state === "error"
                ? "Global PoP telemetry unreachable"
                : "No regions configured"
          }
          detail={
            state === "error"
              ? "Unable to fetch cross-region RTT and backbone throughput probes."
              : state === "empty"
                ? "Provide region coordinates and arc routes to render the 3D globe."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const activeRegion =
    regionByCode.get(activeCode) ?? regions[0];
  const connectedRoutes = routes.filter(
    (r) => r.from === activeRegion.code || r.to === activeRegion.code,
  );

  return (
    <ProShell
      className={`@container flex h-full min-h-[236px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      <div ref={shellRef} className="flex min-h-0 flex-1 flex-col">
        {/* Top Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border)] bg-[var(--surface-2)]/75 px-2.5 py-1.5 @[480px]:px-3 @[480px]:py-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
              <Globe2 size={13} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[11.5px] font-semibold tracking-tight text-[var(--fg)] @[480px]:text-[12px]">
                {title}
              </h3>
              <p className="hidden truncate font-mono text-[9.5px] text-[var(--muted)] @[460px]:block">
                {regions.length} PoPs · {routes.length} active arcs · Drag globe to spin
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[9.5px] font-semibold tabular-nums text-[var(--fg-2)]">
              <Radio size={10} className="text-[var(--accent)]" aria-hidden="true" />
              <span>{activeRegion.code}</span>
              <span className="text-[var(--muted)]">·</span>
              <span>{activeRegion.rttMs}ms</span>
            </span>

            <button
              type="button"
              aria-pressed={spinEnabled}
              disabled={disabled || reduced}
              onClick={() => setSpinEnabled((prev) => !prev)}
              aria-label={spinEnabled ? "Pause auto-spin" : "Resume auto-spin"}
              title={reduced ? "Reduced motion active" : spinEnabled ? "Pause spin" : "Auto-spin"}
              className="inline-flex h-6 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-[10px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {spinEnabled && !reduced ? (
                <Pause size={10} aria-hidden="true" />
              ) : (
                <Play size={10} aria-hidden="true" />
              )}
              <span className="hidden @[400px]:inline">Spin</span>
            </button>
          </div>
        </div>

        {/* Main 3D Globe Stage + Side Telemetry Inspector (Responsive) */}
        <div className="relative flex min-h-[146px] flex-1 flex-col @[560px]:flex-row">
          <div
            ref={canvasWrapRef}
            className="relative min-h-[146px] flex-1 overflow-hidden bg-[var(--canvas)]/35"
          >
            <canvas
              ref={canvasRef}
              tabIndex={disabled ? -1 : 0}
              role="application"
              aria-label={`Interactive 3D orthographic globe focused on ${activeRegion.name}, ${activeRegion.rttMs} milliseconds RTT, ${activeRegion.throughputGbps} Gbps throughput. Drag or press Arrow keys to rotate.`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleCanvasKeyDown}
              className={`block h-full w-full touch-none select-none ${
                disabled
                  ? "cursor-not-allowed"
                  : isDragging
                    ? "cursor-grabbing"
                    : "cursor-grab"
              }`}
            />

            {/* Floating Compact Selected Region HUD on narrow cards */}
            <div className="pointer-events-none absolute left-2 top-2 flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)]/85 px-2 py-1 backdrop-blur-xs @[560px]:hidden">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              <span className="text-[10px] font-semibold text-[var(--fg)]">
                {activeRegion.name}
              </span>
              <span className="font-mono text-[9.5px] tabular-nums text-[var(--muted)]">
                {activeRegion.throughputGbps.toFixed(1)} Gbps
              </span>
            </div>
          </div>

          {/* Expanded Telemetry Side Panel at >= 560px */}
          <aside
            aria-label="Selected region telemetry details"
            className="hidden w-[196px] shrink-0 flex-col justify-between border-l border-[var(--border)] bg-[var(--surface-2)]/40 p-2.5 @[560px]:flex @[760px]:w-[228px]"
          >
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold tracking-wider text-[var(--accent)]">
                  {activeRegion.code}
                </span>
                <span
                  className="rounded-full px-1.5 py-0.25 text-[9px] font-semibold capitalize"
                  style={{
                    color:
                      activeRegion.status === "elevated"
                        ? "color-mix(in srgb, #f59e0b 75%, var(--fg))"
                        : "color-mix(in srgb, #10b981 70%, var(--fg))",
                    backgroundColor:
                      activeRegion.status === "elevated"
                        ? "color-mix(in srgb, #f59e0b 14%, transparent)"
                        : "color-mix(in srgb, #10b981 14%, transparent)",
                  }}
                >
                  {activeRegion.status}
                </span>
              </div>

              <p className="text-[12px] font-semibold leading-tight text-[var(--fg)]">
                {activeRegion.name}
              </p>

              <div className="grid grid-cols-2 gap-1.5">
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1.5">
                  <span className="flex items-center gap-1 text-[9px] text-[var(--muted)]">
                    <Activity size={9} className="text-[var(--accent)]" aria-hidden="true" />
                    Edge RTT
                  </span>
                  <p className="mt-0.5 font-mono text-[13px] font-bold tabular-nums text-[var(--fg)]">
                    {activeRegion.rttMs}ms
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1.5">
                  <span className="flex items-center gap-1 text-[9px] text-[var(--muted)]">
                    <Zap size={9} className="text-sky-500" aria-hidden="true" />
                    Ingress
                  </span>
                  <p className="mt-0.5 font-mono text-[13px] font-bold tabular-nums text-[var(--fg)]">
                    {activeRegion.throughputGbps.toFixed(1)}G
                  </p>
                </div>
              </div>

              {/* Connected Backbone Peer Routes */}
              <div className="mt-0.5">
                <p className="mb-1 text-[9.5px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Backbone Peers ({connectedRoutes.length})
                </p>
                <div className="flex flex-col gap-1">
                  {connectedRoutes.map((route) => {
                    const peer =
                      route.from === activeRegion.code ? route.to : route.from;
                    return (
                      <button
                        key={route.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => setActiveCode(peer)}
                        className="flex items-center justify-between rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 font-mono text-[10px] tabular-nums transition hover:border-[var(--accent)]/60 disabled:cursor-not-allowed"
                      >
                        <span className="font-semibold text-[var(--fg)]">
                          {activeRegion.code} → {peer}
                        </span>
                        <span className="text-[var(--muted)]">
                          {route.rttMs}ms · {route.throughputGbps.toFixed(0)}G
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-2 border-t border-[var(--border)] pt-1.5 font-mono text-[9.5px] tabular-nums text-[var(--muted)]">
              {(activeRegion.activeConns / 1000).toFixed(1)}k active TLS sessions
            </div>
          </aside>
        </div>

        {/* Selectable 6-Region Telemetry Chips Strip */}
        <div
          role="radiogroup"
          aria-label="Select global region"
          className="grid shrink-0 grid-cols-3 gap-1 border-t border-[var(--border)] bg-[var(--surface-2)]/75 p-1.5 @[480px]:grid-cols-6 @[480px]:gap-1.5 @[480px]:px-2.5 @[480px]:py-2"
        >
          {regions.map((region) => {
            const isSelected = region.code === activeRegion.code;
            return (
              <button
                key={region.code}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={disabled}
                onClick={() => setActiveCode(region.code)}
                className={`relative flex flex-col items-start rounded-lg border px-2 py-1 text-left transition-colors ${
                  isSelected
                    ? "border-[var(--accent)]/55 text-[var(--fg)]"
                    : "border-[var(--border)] bg-[var(--surface)]/80 text-[var(--muted)] hover:border-[var(--border-hi)] hover:text-[var(--fg-2)]"
                } disabled:cursor-not-allowed`}
              >
                {isSelected && (
                  <motion.span
                    layoutId={`${uid}-globe-region-chip`}
                    transition={snappy}
                    className="pointer-events-none absolute inset-0 rounded-lg bg-[var(--accent-soft)]"
                  />
                )}
                <div className="relative z-10 flex w-full items-center justify-between gap-1">
                  <span className="font-mono text-[10px] font-bold text-[var(--fg)]">
                    {region.code}
                  </span>
                  <span className="font-mono text-[9px] tabular-nums text-[var(--fg-2)]">
                    {region.rttMs}ms
                  </span>
                </div>
                <span className="relative z-10 font-mono text-[8.5px] tabular-nums text-[var(--muted)]">
                  {region.throughputGbps.toFixed(1)} Gbps
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </ProShell>
  );
}

export default ProArcGlobeTelemetry;
