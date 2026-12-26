"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  Crop,
  Download,
  Highlighter,
  ImagePlus,
  RotateCw,
  Square,
  Trash2,
  Undo2,
  X,
  ZoomIn,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type AspectRatioPreset = "free" | "16:9" | "4:3" | "1:1";

export type AnnotationTool = "crop" | "arrow" | "box" | "highlight";

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface VectorAnnotation {
  id: string;
  tool: Exclude<AnnotationTool, "crop">;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}

export interface ExportedCropArtifact {
  dataUrl: string;
  width: number;
  height: number;
  rotation: number;
  zoom: number;
  annotationCount: number;
}

export interface ProImageCropAnnotatorProps {
  imageSrc?: string;
  aspectRatio?: AspectRatioPreset;
  defaultAspectRatio?: AspectRatioPreset;
  onAspectRatioChange?: (ratio: AspectRatioPreset) => void;
  onExport?: (dataUrl: string, metadata: Omit<ExportedCropArtifact, "dataUrl">) => void;
  title?: string;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const ASPECT_PRESETS: readonly { id: AspectRatioPreset; label: string; ratio: number | null }[] = [
  { id: "free", label: "Free", ratio: null },
  { id: "16:9", label: "16:9", ratio: 16 / 9 },
  { id: "4:3", label: "4:3", ratio: 4 / 3 },
  { id: "1:1", label: "1:1", ratio: 1 },
];

const TOOL_SPECS: readonly {
  id: AnnotationTool;
  label: string;
  color: string;
}[] = [
  { id: "crop", label: "Crop", color: "#ffffff" },
  { id: "arrow", label: "Arrow", color: "#f75001" },
  { id: "box", label: "Box", color: "#38bdf8" },
  { id: "highlight", label: "Highlight", color: "#facc15" },
];

const INITIAL_ANNOTATIONS: VectorAnnotation[] = [
  {
    id: "ann-seed-1",
    tool: "arrow",
    x1: 0.24,
    y1: 0.26,
    x2: 0.44,
    y2: 0.39,
    color: "#f75001",
  },
];

type DragHandle = "move" | "nw" | "ne" | "sw" | "se";

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function getRatioValue(preset: AspectRatioPreset): number | null {
  return ASPECT_PRESETS.find((p) => p.id === preset)?.ratio ?? null;
}

function fitCropToAspect(
  current: CropRect,
  preset: AspectRatioPreset,
  canvasAspect: number,
): CropRect {
  const targetRatio = getRatioValue(preset);
  if (!targetRatio) return current;
  // Normalized rect aspect in pixels: (w * W) / (h * H) = targetRatio => w / h = targetRatio / canvasAspect
  const normRatio = targetRatio / canvasAspect;
  const cx = current.x + current.w / 2;
  const cy = current.y + current.h / 2;

  let w = current.w;
  let h = w / normRatio;
  if (h > 0.86) {
    h = 0.86;
    w = h * normRatio;
  }
  if (w > 0.9) {
    w = 0.9;
    h = w / normRatio;
  }
  w = clamp(w, 0.14, 0.94);
  h = clamp(h, 0.14, 0.94);

  const x = clamp(cx - w / 2, 0.03, 0.97 - w);
  const y = clamp(cy - h / 2, 0.03, 0.97 - h);
  return { x, y, w, h };
}

/** Paints a high-craft sunlit modernist architectural scene directly onto a 2D canvas. */
function drawArchitecturalScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
) {
  // Twilight-to-golden sky
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
  sky.addColorStop(0, "#0b132b");
  sky.addColorStop(0.42, "#1c2d4a");
  sky.addColorStop(0.76, "#5b4b5c");
  sky.addColorStop(1, "#e07a3f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle low sun halo
  const sunGlow = ctx.createRadialGradient(
    w * 0.76,
    h * 0.56,
    w * 0.01,
    w * 0.76,
    h * 0.56,
    w * 0.34,
  );
  sunGlow.addColorStop(0, "rgba(255, 214, 153, 0.78)");
  sunGlow.addColorStop(0.35, "rgba(247, 118, 46, 0.28)");
  sunGlow.addColorStop(1, "rgba(247, 118, 46, 0)");
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h);

  // Distant geometric horizon ridge
  ctx.fillStyle = "#162033";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.64);
  ctx.lineTo(w * 0.22, h * 0.58);
  ctx.lineTo(w * 0.45, h * 0.62);
  ctx.lineTo(w * 0.72, h * 0.56);
  ctx.lineTo(w, h * 0.61);
  ctx.lineTo(w, h * 0.7);
  ctx.lineTo(0, h * 0.7);
  ctx.closePath();
  ctx.fill();

  // Reflecting pool foreground
  const pool = ctx.createLinearGradient(0, h * 0.68, 0, h);
  pool.addColorStop(0, "#1d2738");
  pool.addColorStop(0.45, "#141a26");
  pool.addColorStop(1, "#090c12");
  ctx.fillStyle = pool;
  ctx.fillRect(0, h * 0.68, w, h * 0.32);

  // Warm water reflection streak
  const waterGlow = ctx.createLinearGradient(w * 0.56, h * 0.68, w * 0.85, h);
  waterGlow.addColorStop(0, "rgba(247, 134, 62, 0.32)");
  waterGlow.addColorStop(1, "rgba(247, 134, 62, 0)");
  ctx.fillStyle = waterGlow;
  ctx.fillRect(w * 0.48, h * 0.68, w * 0.44, h * 0.32);

  // Subtle horizontal water ripples
  ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
  ctx.lineWidth = Math.max(1, h * 0.0025);
  for (let i = 0; i < 9; i++) {
    const ry = h * (0.71 + i * 0.032);
    ctx.beginPath();
    ctx.moveTo(w * (0.1 + (i % 3) * 0.08), ry);
    ctx.lineTo(w * (0.88 - (i % 2) * 0.14), ry);
    ctx.stroke();
  }

  // Main Brutalist Concrete Tower (Left)
  const towerGrad = ctx.createLinearGradient(w * 0.14, h * 0.18, w * 0.42, h * 0.68);
  towerGrad.addColorStop(0, "#d8dde6");
  towerGrad.addColorStop(0.6, "#aeb7c6");
  towerGrad.addColorStop(1, "#7b8598");
  ctx.fillStyle = towerGrad;
  ctx.fillRect(w * 0.15, h * 0.2, w * 0.24, h * 0.48);

  // Shadowed side plane of tower
  ctx.fillStyle = "#364054";
  ctx.beginPath();
  ctx.moveTo(w * 0.39, h * 0.2);
  ctx.lineTo(w * 0.46, h * 0.25);
  ctx.lineTo(w * 0.46, h * 0.68);
  ctx.lineTo(w * 0.39, h * 0.68);
  ctx.closePath();
  ctx.fill();

  // Architectural vertical louvers on tower
  ctx.strokeStyle = "rgba(18, 24, 38, 0.24)";
  ctx.lineWidth = Math.max(1, w * 0.0025);
  for (let i = 1; i <= 7; i++) {
    const lx = w * (0.15 + i * 0.03);
    ctx.beginPath();
    ctx.moveTo(lx, h * 0.22);
    ctx.lineTo(lx, h * 0.66);
    ctx.stroke();
  }

  // Cantilevered Upper Pavilion Slab
  ctx.fillStyle = "#eef2f7";
  ctx.fillRect(w * 0.29, h * 0.36, w * 0.52, h * 0.065);
  // Crisp underside shadow
  ctx.fillStyle = "#222b3d";
  ctx.fillRect(w * 0.29, h * 0.425, w * 0.52, h * 0.025);

  // Warm Illuminated Glass Gallery Bay
  const glass = ctx.createLinearGradient(w * 0.33, h * 0.45, w * 0.77, h * 0.66);
  glass.addColorStop(0, "#f59e0b");
  glass.addColorStop(0.55, "#d97706");
  glass.addColorStop(1, "#7c2d12");
  ctx.fillStyle = glass;
  ctx.fillRect(w * 0.33, h * 0.45, w * 0.43, h * 0.21);

  // Steel glass mullions
  ctx.strokeStyle = "#161d2b";
  ctx.lineWidth = Math.max(1.5, w * 0.004);
  for (let i = 0; i <= 5; i++) {
    const mx = w * (0.33 + i * (0.43 / 5));
    ctx.beginPath();
    ctx.moveTo(mx, h * 0.45);
    ctx.lineTo(mx, h * 0.66);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(w * 0.33, h * 0.555);
  ctx.lineTo(w * 0.76, h * 0.555);
  ctx.stroke();

  // Diagonal architectural reflection streak across glass
  ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
  ctx.beginPath();
  ctx.moveTo(w * 0.42, h * 0.45);
  ctx.lineTo(w * 0.52, h * 0.45);
  ctx.lineTo(w * 0.41, h * 0.66);
  ctx.lineTo(w * 0.33, h * 0.66);
  ctx.closePath();
  ctx.fill();

  // Concrete plinth base
  ctx.fillStyle = "#cbd3df";
  ctx.fillRect(w * 0.12, h * 0.66, w * 0.74, h * 0.032);

  // Warm glass reflection on water
  const glassReflect = ctx.createLinearGradient(0, h * 0.692, 0, h * 0.92);
  glassReflect.addColorStop(0, "rgba(245, 158, 11, 0.28)");
  glassReflect.addColorStop(1, "rgba(245, 158, 11, 0)");
  ctx.fillStyle = glassReflect;
  ctx.fillRect(w * 0.33, h * 0.692, w * 0.43, h * 0.24);
}

function drawVectorAnnotations(
  ctx: CanvasRenderingContext2D,
  annotations: readonly VectorAnnotation[],
  w: number,
  h: number,
) {
  for (const ann of annotations) {
    const x1 = ann.x1 * w;
    const y1 = ann.y1 * h;
    const x2 = ann.x2 * w;
    const y2 = ann.y2 * h;
    ctx.save();

    if (ann.tool === "highlight") {
      const rx = Math.min(x1, x2);
      const ry = Math.min(y1, y2);
      const rw = Math.abs(x2 - x1);
      const rh = Math.max(10, Math.abs(y2 - y1));
      ctx.fillStyle = "rgba(250, 204, 21, 0.36)";
      ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 4);
      ctx.fill();
      ctx.stroke();
    } else if (ann.tool === "box") {
      const rx = Math.min(x1, x2);
      const ry = Math.min(y1, y2);
      const rw = Math.abs(x2 - x1);
      const rh = Math.abs(y2 - y1);
      ctx.strokeStyle = "rgba(9, 9, 11, 0.65)";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 5);
      ctx.stroke();

      ctx.strokeStyle = ann.color;
      ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 5);
      ctx.fill();
      ctx.stroke();
    } else if (ann.tool === "arrow") {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len > 4) {
        const angle = Math.atan2(dy, dx);
        const headLen = Math.min(18, Math.max(10, len * 0.24));
        const endShaftX = x2 - Math.cos(angle) * (headLen * 0.65);
        const endShaftY = y2 - Math.sin(angle) * (headLen * 0.65);

        // Contrast halo
        ctx.strokeStyle = "rgba(9, 9, 11, 0.7)";
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(endShaftX, endShaftY);
        ctx.stroke();

        // Main shaft
        ctx.strokeStyle = ann.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(endShaftX, endShaftY);
        ctx.stroke();

        // Arrowhead
        ctx.fillStyle = ann.color;
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(
          x2 - headLen * Math.cos(angle - Math.PI / 6),
          y2 - headLen * Math.sin(angle - Math.PI / 6),
        );
        ctx.lineTo(
          x2 - headLen * Math.cos(angle + Math.PI / 6),
          y2 - headLen * Math.sin(angle + Math.PI / 6),
        );
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }
}

export function ProImageCropAnnotator({
  imageSrc,
  aspectRatio: controlledAspect,
  defaultAspectRatio = "16:9",
  onAspectRatioChange,
  onExport,
  title = "Image Crop & Vector Annotator",
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProImageCropAnnotatorProps) {
  const uid = useId();
  const { snappy, reduced } = useProMotion();

  const [aspectRatio, setAspectRatio] = useControllable<AspectRatioPreset>(
    controlledAspect,
    defaultAspectRatio,
    onAspectRatioChange,
  );
  const [tool, setTool] = useState<AnnotationTool>("crop");
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [crop, setCrop] = useState<CropRect>({
    x: 0.1,
    y: 0.14,
    w: 0.8,
    h: 0.72,
  });
  const [annotations, setAnnotations] =
    useState<VectorAnnotation[]>(INITIAL_ANNOTATIONS);
  const [draftAnn, setDraftAnn] = useState<VectorAnnotation | null>(null);
  const [customFileName, setCustomFileName] = useState<string | null>(null);
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 520, height: 325 });
  const [exported, setExported] = useState<ExportedCropArtifact | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const annCounterRef = useRef(2);
  const dragStateRef = useRef<
    | {
        mode: "crop";
        handle: DragHandle;
        startX: number;
        startY: number;
        startCrop: CropRect;
      }
    | {
        mode: "draw";
        id: string;
        tool: Exclude<AnnotationTool, "crop">;
        x1: number;
        y1: number;
        color: string;
      }
    | null
  >(null);

  // Load external imageSrc prop if provided
  useEffect(() => {
    if (!imageSrc) return;
    let active = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (active) setLoadedImage(img);
    };
    img.src = imageSrc;
    return () => {
      active = false;
    };
  }, [imageSrc]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  // Measure canvas stage container cleanly
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 40) return;
      const w = Math.round(rect.width);
      const h = Math.round(Math.max(196, Math.min(360, w * 0.625)));
      setCanvasSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h },
      );
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const renderBaseScene = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      ctx.save();
      ctx.fillStyle = "#090c12";
      ctx.fillRect(0, 0, w, h);

      ctx.translate(w / 2, h / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(zoom, zoom);
      ctx.translate(-w / 2, -h / 2);

      if (loadedImage) {
        const imgAspect = loadedImage.naturalWidth / Math.max(1, loadedImage.naturalHeight);
        const canvasAspect = w / Math.max(1, h);
        let drawW = w;
        let drawH = h;
        if (imgAspect > canvasAspect) {
          drawH = h;
          drawW = h * imgAspect;
        } else {
          drawW = w;
          drawH = w / imgAspect;
        }
        ctx.drawImage(loadedImage, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
      } else {
        drawArchitecturalScene(ctx, w, h);
      }
      ctx.restore();
    },
    [loadedImage, rotation, zoom],
  );

  // Paint HiDPI interactive canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || state !== "ready") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const { width: w, height: h } = canvasSize;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Base image or architectural scene
    renderBaseScene(ctx, w, h);

    // 2. Vector annotations (committed + active draft)
    const allAnnotations = draftAnn ? [...annotations, draftAnn] : annotations;
    drawVectorAnnotations(ctx, allAnnotations, w, h);

    // 3. Crop scrim outside active crop frame
    const cx = crop.x * w;
    const cy = crop.y * h;
    const cw = crop.w * w;
    const ch = crop.h * h;

    ctx.fillStyle = "rgba(9, 9, 11, 0.54)";
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.rect(cx, cy, cw, ch);
    ctx.fill("evenodd");

    // 4. Rule-of-thirds grid inside crop frame
    ctx.strokeStyle = "rgba(255, 255, 255, 0.26)";
    ctx.lineWidth = 1;
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + (cw * i) / 3, cy);
      ctx.lineTo(cx + (cw * i) / 3, cy + ch);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy + (ch * i) / 3);
      ctx.lineTo(cx + cw, cy + (ch * i) / 3);
      ctx.stroke();
    }

    // 5. Crop frame border & corner brackets
    ctx.strokeStyle = tool === "crop" ? "#ffffff" : "rgba(255,255,255,0.62)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1);

    const bracket = Math.min(16, cw * 0.22, ch * 0.22);
    ctx.strokeStyle = tool === "crop" ? "#f75001" : "#ffffff";
    ctx.lineWidth = 3;
    ctx.lineCap = "square";

    const corners: Array<[number, number, number, number]> = [
      [cx, cy, 1, 1],
      [cx + cw, cy, -1, 1],
      [cx, cy + ch, 1, -1],
      [cx + cw, cy + ch, -1, -1],
    ];
    for (const [x, y, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x, y + sy * bracket);
      ctx.lineTo(x, y);
      ctx.lineTo(x + sx * bracket, y);
      ctx.stroke();
    }

    ctx.restore();
  }, [annotations, canvasSize, crop, draftAnn, renderBaseScene, state, tool]);

  const handleAspectSelect = useCallback(
    (nextAspect: AspectRatioPreset) => {
      if (disabled) return;
      setAspectRatio(nextAspect);
      const canvasAspect = canvasSize.width / Math.max(1, canvasSize.height);
      setCrop((prev) => fitCropToAspect(prev, nextAspect, canvasAspect));
    },
    [canvasSize.height, canvasSize.width, disabled, setAspectRatio],
  );

  const getNormalizedPoint = useCallback(
    (e: PointerEvent<HTMLCanvasElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      return {
        nx: clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1),
        ny: clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1),
      };
    },
    [],
  );

  const detectCropHandle = useCallback(
    (nx: number, ny: number): DragHandle | null => {
      const tolX = 22 / Math.max(1, canvasSize.width);
      const tolY = 22 / Math.max(1, canvasSize.height);
      const left = crop.x;
      const right = crop.x + crop.w;
      const top = crop.y;
      const bottom = crop.y + crop.h;

      if (Math.abs(nx - left) <= tolX && Math.abs(ny - top) <= tolY) return "nw";
      if (Math.abs(nx - right) <= tolX && Math.abs(ny - top) <= tolY) return "ne";
      if (Math.abs(nx - left) <= tolX && Math.abs(ny - bottom) <= tolY)
        return "sw";
      if (Math.abs(nx - right) <= tolX && Math.abs(ny - bottom) <= tolY)
        return "se";
      if (nx >= left && nx <= right && ny >= top && ny <= bottom) return "move";
      return null;
    },
    [canvasSize.height, canvasSize.width, crop.h, crop.w, crop.x, crop.y],
  );

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLCanvasElement>) => {
      if (disabled) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const { nx, ny } = getNormalizedPoint(e);

      if (tool === "crop") {
        const handle = detectCropHandle(nx, ny);
        if (!handle) return;
        dragStateRef.current = {
          mode: "crop",
          handle,
          startX: nx,
          startY: ny,
          startCrop: crop,
        };
      } else {
        annCounterRef.current += 1;
        const spec = TOOL_SPECS.find((t) => t.id === tool);
        const color = spec?.color ?? "#f75001";
        const id = `ann-${annCounterRef.current}`;
        dragStateRef.current = {
          mode: "draw",
          id,
          tool,
          x1: nx,
          y1: ny,
          color,
        };
        setDraftAnn({
          id,
          tool,
          x1: nx,
          y1: ny,
          x2: nx,
          y2: ny,
          color,
        });
      }
    },
    [crop, detectCropHandle, disabled, getNormalizedPoint, tool],
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLCanvasElement>) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const { nx, ny } = getNormalizedPoint(e);

      if (drag.mode === "draw") {
        setDraftAnn({
          id: drag.id,
          tool: drag.tool,
          x1: drag.x1,
          y1: drag.y1,
          x2: nx,
          y2: ny,
          color: drag.color,
        });
        return;
      }

      const dx = nx - drag.startX;
      const dy = ny - drag.startY;
      const sc = drag.startCrop;
      const minSize = 0.14;
      const ratioTarget = getRatioValue(aspectRatio);
      const canvasAspect = canvasSize.width / Math.max(1, canvasSize.height);
      const normRatio = ratioTarget ? ratioTarget / canvasAspect : null;

      if (drag.handle === "move") {
        setCrop({
          x: clamp(sc.x + dx, 0, 1 - sc.w),
          y: clamp(sc.y + dy, 0, 1 - sc.h),
          w: sc.w,
          h: sc.h,
        });
        return;
      }

      let x = sc.x;
      let y = sc.y;
      let w = sc.w;
      let h = sc.h;

      if (drag.handle === "se") {
        w = clamp(sc.w + dx, minSize, 1 - sc.x);
        h = normRatio
          ? clamp(w / normRatio, minSize, 1 - sc.y)
          : clamp(sc.h + dy, minSize, 1 - sc.y);
        if (normRatio) w = h * normRatio;
      } else if (drag.handle === "sw") {
        const right = sc.x + sc.w;
        w = clamp(sc.w - dx, minSize, right);
        h = normRatio
          ? clamp(w / normRatio, minSize, 1 - sc.y)
          : clamp(sc.h + dy, minSize, 1 - sc.y);
        if (normRatio) w = h * normRatio;
        x = right - w;
      } else if (drag.handle === "ne") {
        const bottom = sc.y + sc.h;
        w = clamp(sc.w + dx, minSize, 1 - sc.x);
        h = normRatio
          ? clamp(w / normRatio, minSize, bottom)
          : clamp(sc.h - dy, minSize, bottom);
        if (normRatio) w = h * normRatio;
        y = bottom - h;
      } else if (drag.handle === "nw") {
        const right = sc.x + sc.w;
        const bottom = sc.y + sc.h;
        w = clamp(sc.w - dx, minSize, right);
        h = normRatio
          ? clamp(w / normRatio, minSize, bottom)
          : clamp(sc.h - dy, minSize, bottom);
        if (normRatio) w = h * normRatio;
        x = right - w;
        y = bottom - h;
      }

      setCrop({ x, y, w, h });
    },
    [aspectRatio, canvasSize.height, canvasSize.width, getNormalizedPoint],
  );

  const handlePointerUp = useCallback(
    (e: PointerEvent<HTMLCanvasElement>) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      dragStateRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }

      if (drag.mode === "draw") {
        const { nx, ny } = getNormalizedPoint(e);
        if (Math.hypot(nx - drag.x1, ny - drag.y1) > 0.025) {
          setAnnotations((prev) => [
            ...prev,
            {
              id: drag.id,
              tool: drag.tool,
              x1: drag.x1,
              y1: drag.y1,
              x2: nx,
              y2: ny,
              color: drag.color,
            },
          ]);
        }
        setDraftAnn(null);
      }
    },
    [getNormalizedPoint],
  );

  const handleCanvasKeyDown = useCallback(
    (e: KeyboardEvent<HTMLCanvasElement>) => {
      if (disabled) return;
      const step = e.shiftKey ? 0.06 : 0.02;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setCrop((c) => ({ ...c, x: clamp(c.x - step, 0, 1 - c.w) }));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setCrop((c) => ({ ...c, x: clamp(c.x + step, 0, 1 - c.w) }));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setCrop((c) => ({ ...c, y: clamp(c.y - step, 0, 1 - c.h) }));
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setCrop((c) => ({ ...c, y: clamp(c.y + step, 0, 1 - c.h) }));
      }
    },
    [disabled],
  );

  const handlePickLocalImage = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    const img = new Image();
    img.onload = () => {
      setLoadedImage(img);
      setCustomFileName(file.name);
      setExported(null);
    };
    img.src = url;
  }, []);

  const handleExportPng = useCallback(() => {
    if (disabled) return;
    const scale = 2;
    const fullW = Math.round(canvasSize.width * scale);
    const fullH = Math.round(canvasSize.height * scale);

    const composite = document.createElement("canvas");
    composite.width = fullW;
    composite.height = fullH;
    const compCtx = composite.getContext("2d");
    if (!compCtx) return;

    renderBaseScene(compCtx, fullW, fullH);
    drawVectorAnnotations(compCtx, annotations, fullW, fullH);

    const sx = Math.round(crop.x * fullW);
    const sy = Math.round(crop.y * fullH);
    const sw = Math.max(16, Math.round(crop.w * fullW));
    const sh = Math.max(16, Math.round(crop.h * fullH));

    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    const outCtx = out.getContext("2d");
    if (!outCtx) return;

    outCtx.drawImage(composite, sx, sy, sw, sh, 0, 0, sw, sh);
    const dataUrl = out.toDataURL("image/png");
    const artifact: ExportedCropArtifact = {
      dataUrl,
      width: sw,
      height: sh,
      rotation,
      zoom,
      annotationCount: annotations.length,
    };
    setExported(artifact);
    onExport?.(dataUrl, {
      width: sw,
      height: sh,
      rotation,
      zoom,
      annotationCount: annotations.length,
    });
  }, [
    annotations,
    canvasSize.height,
    canvasSize.width,
    crop.h,
    crop.w,
    crop.x,
    crop.y,
    disabled,
    onExport,
    renderBaseScene,
    rotation,
    zoom,
  ]);

  const cropPixelDims = useMemo(
    () => ({
      w: Math.round(crop.w * canvasSize.width * 2),
      h: Math.round(crop.h * canvasSize.height * 2),
    }),
    [canvasSize.height, canvasSize.width, crop.h, crop.w],
  );

  if (state !== "ready") {
    return (
      <ProShell className={className}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Preparing HiDPI canvas viewport"
              : state === "empty"
                ? "No image loaded on stage"
                : "Canvas renderer unavailable"
          }
          detail={
            state === "empty"
              ? "Upload a local image or restore the architectural demo scene."
              : state === "error"
                ? "Hardware 2D context failed to initialize."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  return (
    <ProShell
      className={`@container flex flex-col ${disabled ? "pointer-events-none opacity-60" : ""} ${className}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
            <Crop size={13} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </p>
            <p className="truncate font-mono text-[10px] tabular-nums text-[var(--muted)]">
              {cropPixelDims.w}×{cropPixelDims.h}px · {rotation}° ·{" "}
              {zoom.toFixed(2)}×{customFileName ? ` · ${customFileName}` : ""}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePickLocalImage}
            className="sr-only"
            aria-label="Load local image into canvas"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[10.5px] font-medium text-[var(--fg)] transition hover:border-[var(--border-hi)]"
          >
            <ImagePlus size={11} />
            <span className="hidden @sm:inline">Load Image</span>
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[10.5px] font-semibold text-[var(--accent-fg)] transition hover:opacity-90"
          >
            <Download size={11} />
            <span>Export PNG</span>
          </button>
        </div>
      </div>

      {/* Toolbar: Vector Tools + Aspect Presets */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2">
        <div
          role="radiogroup"
          aria-label="Canvas annotation tool"
          className="flex items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-0.5"
        >
          {TOOL_SPECS.map((item) => {
            const isActive = tool === item.id;
            const Icon =
              item.id === "crop"
                ? Crop
                : item.id === "arrow"
                  ? ArrowUpRight
                  : item.id === "box"
                    ? Square
                    : Highlighter;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={isActive}
                onClick={() => setTool(item.id)}
                className={`relative inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-semibold transition ${
                  isActive
                    ? "text-[var(--accent-fg)]"
                    : "text-[var(--muted)] hover:text-[var(--fg)]"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={`${uid}-tool-pill`}
                    transition={snappy}
                    className="absolute inset-0 rounded-md bg-[var(--accent)]"
                  />
                )}
                <Icon size={11} className="relative z-10" />
                <span className="relative z-10 hidden @sm:inline">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Aspect Ratio Selector */}
        <div
          role="group"
          aria-label="Crop aspect ratio"
          className="flex items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-0.5"
        >
          {ASPECT_PRESETS.map((preset) => {
            const isActive = aspectRatio === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleAspectSelect(preset.id)}
                className={`rounded-md px-2 py-1 font-mono text-[10px] font-semibold transition ${
                  isActive
                    ? "bg-[var(--surface)] text-[var(--fg)] shadow-xs"
                    : "text-[var(--muted)] hover:text-[var(--fg)]"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* HiDPI Interactive Canvas Stage */}
      <div className="p-3">
        <div
          ref={stageRef}
          className="relative w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[#090c12]"
        >
          <canvas
            ref={canvasRef}
            tabIndex={0}
            role="application"
            aria-label={`Interactive image canvas. Current tool: ${tool}. Use arrow keys to nudge crop frame.`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={handleCanvasKeyDown}
            style={{
              width: "100%",
              height: `${canvasSize.height}px`,
              touchAction: "none",
            }}
            className={`block select-none focus-visible:outline-none ${
              tool === "crop" ? "cursor-move" : "cursor-crosshair"
            }`}
          />

          <div className="pointer-events-none absolute bottom-2 left-2 rounded-md border border-white/15 bg-black/60 px-2 py-0.5 font-mono text-[9.5px] text-white/90 backdrop-blur-sm">
            {tool === "crop"
              ? "Drag frame or corners to crop"
              : `Drag on image to draw ${tool}`}
          </div>
        </div>

        {/* Bottom Transform & Annotation History Controls */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-[140px] flex-1 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5">
            <ZoomIn size={12} className="shrink-0 text-[var(--muted)]" />
            <input
              type="range"
              min={1}
              max={2.4}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              aria-label="Canvas zoom level"
              className="nudge-range h-1.5 min-w-0 flex-1"
            />
            <span className="w-9 shrink-0 text-right font-mono text-[10px] tabular-nums text-[var(--fg-2)]">
              {zoom.toFixed(2)}×
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              aria-label="Rotate 90 degrees clockwise"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-[10.5px] font-semibold text-[var(--fg)] transition hover:border-[var(--border-hi)]"
            >
              <RotateCw size={11} />
              <span>90°</span>
            </button>
            <button
              type="button"
              disabled={annotations.length === 0}
              onClick={() => setAnnotations((prev) => prev.slice(0, -1))}
              aria-label="Undo last annotation"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 text-[10.5px] font-medium text-[var(--fg)] transition hover:border-[var(--border-hi)] disabled:opacity-40"
            >
              <Undo2 size={11} />
              <span className="hidden @sm:inline">Undo</span>
            </button>
            <button
              type="button"
              disabled={annotations.length === 0}
              onClick={() => setAnnotations([])}
              aria-label="Clear all annotations"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 text-[10.5px] font-medium text-[var(--muted)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:opacity-40"
            >
              <Trash2 size={11} />
              <span>Clear ({annotations.length})</span>
            </button>
          </div>
        </div>

        {/* Live Cropped PNG Preview Strip */}
        <AnimatePresence initial={false}>
          {exported && (
            <motion.div
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
              transition={snappy}
              className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hi)] bg-[var(--surface-2)] p-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div
                  role="img"
                  aria-label={`Exported cropped PNG preview (${exported.width} by ${exported.height} pixels)`}
                  className="h-12 w-20 shrink-0 rounded-lg border border-[var(--border-hi)] bg-[#090c12]"
                  style={{
                    backgroundImage: `url(${exported.dataUrl})`,
                    backgroundSize: "contain",
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "center",
                  }}
                />
                <div className="min-w-0">
                  <p className="truncate text-[11.5px] font-semibold text-[var(--fg)]">
                    Cropped PNG Ready
                  </p>
                  <p className="truncate font-mono text-[10px] tabular-nums text-[var(--muted)]">
                    {exported.width}×{exported.height}px ·{" "}
                    {exported.annotationCount} vectors · {exported.rotation}°
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <a
                  href={exported.dataUrl}
                  download={`nudge-crop-${exported.width}x${exported.height}.png`}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hi)] bg-[var(--surface)] px-2.5 py-1 text-[10.5px] font-semibold text-[var(--fg)] transition hover:border-[var(--accent)]"
                >
                  <Download size={11} />
                  Save
                </a>
                <button
                  type="button"
                  onClick={() => setExported(null)}
                  aria-label="Dismiss exported preview"
                  className="rounded-md p-1 text-[var(--muted)] hover:text-[var(--fg)]"
                >
                  <X size={12} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ProShell>
  );
}

export default ProImageCropAnnotator;
