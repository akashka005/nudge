"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  Magnet,
  Maximize2,
  Network,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type ClusterId = "edge" | "core" | "data";

export interface ForceGraphNode {
  id: string;
  label: string;
  cluster: ClusterId;
  role: string;
  rps: number;
  latencyMs: number;
  status: "healthy" | "degraded" | "hot";
}

export interface ForceGraphLink {
  source: string;
  target: string;
  trafficGbps: number;
}

export interface ProForceClusterGraphProps {
  title?: string;
  nodes?: ForceGraphNode[];
  links?: ForceGraphLink[];
  clusterGravity?: boolean;
  defaultClusterGravity?: boolean;
  onClusterGravityChange?: (enabled: boolean) => void;
  selectedNodeId?: string | null;
  defaultSelectedNodeId?: string | null;
  onSelectNode?: (nodeId: string | null) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

interface SimNode {
  id: string;
  index: number;
  cluster: ClusterId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  degree: number;
}

interface SimLink {
  sourceIdx: number;
  targetIdx: number;
  sameCluster: boolean;
  trafficGbps: number;
  phaseOffset: number;
}

interface ClusterStyle {
  label: string;
  rgb: [number, number, number];
  hex: string;
  centroid: [number, number];
}

const CLUSTER_META: Record<ClusterId, ClusterStyle> = {
  edge: {
    label: "Edge",
    rgb: [247, 80, 1],
    hex: "#f75001",
    centroid: [-0.34, -0.22],
  },
  core: {
    label: "Core",
    rgb: [14, 165, 233],
    hex: "#0ea5e9",
    centroid: [0.34, -0.18],
  },
  data: {
    label: "Data",
    rgb: [16, 185, 129],
    hex: "#10b981",
    centroid: [0.0, 0.34],
  },
};

const CLUSTER_ORDER: ClusterId[] = ["edge", "core", "data"];

export const DEFAULT_FORCE_NODES: ForceGraphNode[] = [
  // Edge cluster (6)
  { id: "cdn-pop", label: "cdn-pop", cluster: "edge", role: "Anycast PoP Ingress", rps: 48200, latencyMs: 6, status: "healthy" },
  { id: "waf-shield", label: "waf-shield", cluster: "edge", role: "L7 WAF Filter", rps: 44100, latencyMs: 9, status: "healthy" },
  { id: "api-gw", label: "api-gw", cluster: "edge", role: "Envoy API Gateway", rps: 39400, latencyMs: 14, status: "hot" },
  { id: "auth-edge", label: "auth-edge", cluster: "edge", role: "JWT & OAuth Verifier", rps: 31800, latencyMs: 11, status: "healthy" },
  { id: "rate-lim", label: "rate-lim", cluster: "edge", role: "Token Bucket Limiter", rps: 38900, latencyMs: 4, status: "healthy" },
  { id: "ws-mux", label: "ws-mux", cluster: "edge", role: "Realtime WebSocket Mux", rps: 19600, latencyMs: 18, status: "healthy" },

  // Core cluster (6)
  { id: "mesh-rt", label: "mesh-rt", cluster: "core", role: "Service Mesh Router", rps: 35200, latencyMs: 16, status: "healthy" },
  { id: "order-svc", label: "order-svc", cluster: "core", role: "Order State Machine", rps: 14300, latencyMs: 32, status: "healthy" },
  { id: "billing", label: "billing", cluster: "core", role: "Usage Metering Ledger", rps: 8700, latencyMs: 44, status: "degraded" },
  { id: "ml-infer", label: "ml-infer", cluster: "core", role: "Embedding & Ranker", rps: 11200, latencyMs: 68, status: "hot" },
  { id: "event-bus", label: "event-bus", cluster: "core", role: "Kafka Event Broker", rps: 52400, latencyMs: 12, status: "healthy" },
  { id: "notify", label: "notify", cluster: "core", role: "Webhook Dispatcher", rps: 6400, latencyMs: 27, status: "healthy" },

  // Data cluster (6)
  { id: "pg-prim", label: "pg-prim", cluster: "data", role: "Postgres Primary RW", rps: 12800, latencyMs: 21, status: "healthy" },
  { id: "pg-repl", label: "pg-repl", cluster: "data", role: "Postgres Read Replica", rps: 24500, latencyMs: 13, status: "healthy" },
  { id: "redis-hot", label: "redis-hot", cluster: "data", role: "Redis Cluster Cache", rps: 81400, latencyMs: 2, status: "hot" },
  { id: "click-olap", label: "click-olap", cluster: "data", role: "ClickHouse Analytics", rps: 9300, latencyMs: 52, status: "healthy" },
  { id: "blob-s3", label: "blob-s3", cluster: "data", role: "Object Artifact Store", rps: 7100, latencyMs: 38, status: "healthy" },
  { id: "vec-idx", label: "vec-idx", cluster: "data", role: "HNSW Vector Index", rps: 10900, latencyMs: 29, status: "healthy" },
];

export const DEFAULT_FORCE_LINKS: ForceGraphLink[] = [
  // Edge intra-cluster
  { source: "cdn-pop", target: "waf-shield", trafficGbps: 18.4 },
  { source: "waf-shield", target: "api-gw", trafficGbps: 16.2 },
  { source: "api-gw", target: "auth-edge", trafficGbps: 7.4 },
  { source: "api-gw", target: "rate-lim", trafficGbps: 5.9 },
  { source: "cdn-pop", target: "ws-mux", trafficGbps: 9.1 },
  { source: "auth-edge", target: "ws-mux", trafficGbps: 3.2 },

  // Edge -> Core bridges
  { source: "api-gw", target: "mesh-rt", trafficGbps: 15.1 },
  { source: "ws-mux", target: "event-bus", trafficGbps: 8.6 },
  { source: "rate-lim", target: "redis-hot", trafficGbps: 4.5 },

  // Core intra-cluster
  { source: "mesh-rt", target: "order-svc", trafficGbps: 9.8 },
  { source: "mesh-rt", target: "billing", trafficGbps: 5.4 },
  { source: "mesh-rt", target: "ml-infer", trafficGbps: 11.3 },
  { source: "order-svc", target: "event-bus", trafficGbps: 8.9 },
  { source: "billing", target: "event-bus", trafficGbps: 4.7 },
  { source: "event-bus", target: "notify", trafficGbps: 6.1 },
  { source: "order-svc", target: "billing", trafficGbps: 4.2 },

  // Core -> Data bridges
  { source: "order-svc", target: "pg-prim", trafficGbps: 7.6 },
  { source: "billing", target: "pg-prim", trafficGbps: 3.9 },
  { source: "mesh-rt", target: "pg-repl", trafficGbps: 6.8 },
  { source: "ml-infer", target: "vec-idx", trafficGbps: 12.4 },
  { source: "ml-infer", target: "blob-s3", trafficGbps: 5.3 },
  { source: "event-bus", target: "click-olap", trafficGbps: 14.2 },
  { source: "auth-edge", target: "redis-hot", trafficGbps: 6.1 },

  // Data intra-cluster
  { source: "pg-prim", target: "pg-repl", trafficGbps: 11.5 },
  { source: "pg-repl", target: "redis-hot", trafficGbps: 5.2 },
  { source: "pg-repl", target: "click-olap", trafficGbps: 6.7 },
  { source: "vec-idx", target: "blob-s3", trafficGbps: 4.8 },
  { source: "click-olap", target: "blob-s3", trafficGbps: 7.9 },
];

function buildSimulationState(
  nodes: ForceGraphNode[],
  links: ForceGraphLink[],
): { simNodes: SimNode[]; simLinks: SimLink[] } {
  const idToIndex = new Map<string, number>();
  const degreeCounts = new Array<number>(nodes.length).fill(0);

  nodes.forEach((n, idx) => {
    idToIndex.set(n.id, idx);
  });

  const simLinks: SimLink[] = [];
  links.forEach((link, idx) => {
    const s = idToIndex.get(link.source);
    const t = idToIndex.get(link.target);
    if (s === undefined || t === undefined || s === t) return;
    degreeCounts[s] += 1;
    degreeCounts[t] += 1;
    simLinks.push({
      sourceIdx: s,
      targetIdx: t,
      sameCluster: nodes[s].cluster === nodes[t].cluster,
      trafficGbps: link.trafficGbps,
      phaseOffset: ((idx * 0.37) % 1),
    });
  });

  const clusterCounters: Record<ClusterId, number> = {
    edge: 0,
    core: 0,
    data: 0,
  };

  const simNodes: SimNode[] = nodes.map((n, idx) => {
    const cIndex = clusterCounters[n.cluster];
    clusterCounters[n.cluster] += 1;
    const [cx, cy] = CLUSTER_META[n.cluster].centroid;
    const angle = cIndex * 1.04719755 + idx * 0.17;
    const ring = 44 + (cIndex % 2) * 18;
    const deg = degreeCounts[idx];
    return {
      id: n.id,
      index: idx,
      cluster: n.cluster,
      x: cx * 240 + Math.cos(angle) * ring,
      y: cy * 190 + Math.sin(angle) * ring,
      vx: 0,
      vy: 0,
      radius: Math.min(13, 6.8 + deg * 1.05),
      degree: deg,
    };
  });

  return { simNodes, simLinks };
}

function stepPhysics(
  simNodes: SimNode[],
  simLinks: SimLink[],
  useClusterGravity: boolean,
  dragIdx: number,
  dt: number,
) {
  const n = simNodes.length;
  const stepScale = Math.min(1.6, Math.max(0.4, dt * 60));

  // 1. Coulomb pairwise repulsion
  const repulsion = useClusterGravity ? 2450 : 3200;
  for (let i = 0; i < n; i++) {
    const a = simNodes[i];
    for (let j = i + 1; j < n; j++) {
      const b = simNodes[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let distSq = dx * dx + dy * dy;
      if (distSq < 1) {
        dx = 0.7 * ((i + 1) % 3 - 1 || 1);
        dy = 0.7 * ((j + 1) % 3 - 1 || -1);
        distSq = dx * dx + dy * dy;
      }
      const dist = Math.sqrt(distSq);
      const force = (repulsion / (distSq + 180)) * stepScale;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      if (i !== dragIdx) {
        a.vx -= fx;
        a.vy -= fy;
      }
      if (j !== dragIdx) {
        b.vx += fx;
        b.vy += fy;
      }
    }
  }

  // 2. Hooke spring attraction along links
  for (let k = 0; k < simLinks.length; k++) {
    const link = simLinks[k];
    const a = simNodes[link.sourceIdx];
    const b = simNodes[link.targetIdx];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 0.001;
    const restLen = link.sameCluster
      ? useClusterGravity
        ? 46
        : 62
      : useClusterGravity
        ? 112
        : 84;
    const stiffness = link.sameCluster ? 0.036 : 0.018;
    const displacement = dist - restLen;
    const force = displacement * stiffness * stepScale;
    const fx = (dx / dist) * force;
    const fy = (dy / dist) * force;

    if (link.sourceIdx !== dragIdx) {
      a.vx += fx;
      a.vy += fy;
    }
    if (link.targetIdx !== dragIdx) {
      b.vx -= fx;
      b.vy -= fy;
    }
  }

  // 3. Centroid / global gravity + damping + integration
  const damping = Math.pow(0.86, stepScale);
  for (let i = 0; i < n; i++) {
    const node = simNodes[i];
    if (i === dragIdx) {
      node.vx = 0;
      node.vy = 0;
      continue;
    }

    if (useClusterGravity) {
      const [cx, cy] = CLUSTER_META[node.cluster].centroid;
      const targetX = cx * 245;
      const targetY = cy * 185;
      node.vx += (targetX - node.x) * 0.017 * stepScale;
      node.vy += (targetY - node.y) * 0.017 * stepScale;
    } else {
      node.vx += -node.x * 0.0075 * stepScale;
      node.vy += -node.y * 0.0075 * stepScale;
    }

    node.vx *= damping;
    node.vy *= damping;

    // Velocity clamp for stability
    const speed = Math.sqrt(node.vx * node.vx + node.vy * node.vy);
    if (speed > 18) {
      node.vx = (node.vx / speed) * 18;
      node.vy = (node.vy / speed) * 18;
    }

    node.x += node.vx * stepScale;
    node.y += node.vy * stepScale;

    // Soft outer world containment
    if (node.x < -280) node.vx += (-280 - node.x) * 0.08;
    if (node.x > 280) node.vx += (280 - node.x) * 0.08;
    if (node.y < -190) node.vy += (-190 - node.y) * 0.08;
    if (node.y > 190) node.vy += (190 - node.y) * 0.08;
  }
}

export function ProForceClusterGraph({
  title = "Service Topology Force Graph",
  nodes = DEFAULT_FORCE_NODES,
  links = DEFAULT_FORCE_LINKS,
  clusterGravity,
  defaultClusterGravity = true,
  onClusterGravityChange,
  selectedNodeId,
  defaultSelectedNodeId = null,
  onSelectNode,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProForceClusterGraphProps) {
  const { snappy, reduced } = useProMotion();

  const shellRef = useRef<HTMLDivElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isInView = useInViewActive(shellRef, "120px");

  const [gravityEnabled, setGravityEnabled] = useControllable<boolean>(
    clusterGravity,
    defaultClusterGravity,
    onClusterGravityChange,
  );

  const [activeNodeId, setActiveNodeId] = useControllable<string | null>(
    selectedNodeId,
    defaultSelectedNodeId,
    onSelectNode,
  );

  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [zoomPct, setZoomPct] = useState(100);
  const [isDraggingNode, setIsDraggingNode] = useState(false);

  // Matching node IDs from search
  const matchedIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    const set = new Set<string>();
    for (const n of nodes) {
      if (
        n.label.toLowerCase().includes(q) ||
        n.id.toLowerCase().includes(q) ||
        n.role.toLowerCase().includes(q) ||
        n.cluster.toLowerCase().includes(q)
      ) {
        set.add(n.id);
      }
    }
    return set;
  }, [nodes, searchQuery]);

  // Precomputed adjacency map for inspector & highlights
  const adjacencyMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const n of nodes) map.set(n.id, new Set());
    for (const l of links) {
      map.get(l.source)?.add(l.target);
      map.get(l.target)?.add(l.source);
    }
    return map;
  }, [nodes, links]);

  // Mutable simulation refs (never touched during render)
  const simRef = useRef<{ simNodes: SimNode[]; simLinks: SimLink[] } | null>(
    null,
  );
  const cameraRef = useRef({
    zoom: 1,
    targetZoom: 1,
    panX: 0,
    panY: 0,
    targetPanX: 0,
    targetPanY: 0,
  });
  const dragRef = useRef<{
    mode: "none" | "node" | "pan";
    pointerId: number;
    nodeIdx: number;
    startClientX: number;
    startClientY: number;
    lastClientX: number;
    lastClientY: number;
    moved: boolean;
  }>({
    mode: "none",
    pointerId: -1,
    nodeIdx: -1,
    startClientX: 0,
    startClientY: 0,
    lastClientX: 0,
    lastClientY: 0,
    moved: false,
  });

  // Synced reactive state refs for canvas rAF loop
  const nodesRef = useRef(nodes);
  const gravityRef = useRef(gravityEnabled);
  const activeIdRef = useRef(activeNodeId);
  const hoveredIdRef = useRef(hoveredNodeId);
  const matchedIdsRef = useRef(matchedIds);
  const redrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  useEffect(() => {
    gravityRef.current = gravityEnabled;
    // Give simulation gentle impulse when gravity mode toggles
    const sim = simRef.current;
    if (sim) {
      if (reduced) {
        for (let step = 0; step < 50; step++) {
          stepPhysics(sim.simNodes, sim.simLinks, gravityEnabled, -1, 1 / 60);
        }
      } else {
        for (let i = 0; i < sim.simNodes.length; i++) {
          const angle = i * 2.39996;
          sim.simNodes[i].vx += Math.cos(angle) * 1.4;
          sim.simNodes[i].vy += Math.sin(angle) * 1.4;
        }
      }
      redrawRef.current?.();
    }
  }, [gravityEnabled, reduced]);

  useEffect(() => {
    activeIdRef.current = activeNodeId;
    hoveredIdRef.current = hoveredNodeId;
    matchedIdsRef.current = matchedIds;
    redrawRef.current?.();
  }, [activeNodeId, hoveredNodeId, matchedIds]);

  // Build / rebuild physics model when topology changes
  useEffect(() => {
    const built = buildSimulationState(nodes, links);
    // Warm-start physics deterministically so first painted frame is already well-formed
    for (let i = 0; i < 90; i++) {
      stepPhysics(
        built.simNodes,
        built.simLinks,
        gravityRef.current,
        -1,
        1 / 60,
      );
    }
    simRef.current = built;
    redrawRef.current?.();
  }, [nodes, links]);

  // Helper: convert client coordinates to world coordinates
  const clientToWorld = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { wx: 0, wy: 0, baseScale: 1 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const baseScale = Math.min(rect.width / 540, rect.height / 360);
    const cam = cameraRef.current;
    const scale = Math.max(0.25, baseScale * cam.zoom);
    const wx = (sx - rect.width * 0.5 - cam.panX) / scale;
    const wy = (sy - rect.height * 0.5 - cam.panY) / scale;
    return { wx, wy, baseScale };
  }, []);

  const hitTestNode = useCallback(
    (clientX: number, clientY: number): number => {
      const sim = simRef.current;
      if (!sim) return -1;
      const { wx, wy, baseScale } = clientToWorld(clientX, clientY);
      const scale = Math.max(0.25, baseScale * cameraRef.current.zoom);
      const hitPad = 10 / scale;
      let bestIdx = -1;
      let bestDistSq = Infinity;
      for (let i = 0; i < sim.simNodes.length; i++) {
        const node = sim.simNodes[i];
        const dx = wx - node.x;
        const dy = wy - node.y;
        const r = node.radius + hitPad;
        const dSq = dx * dx + dy * dy;
        if (dSq <= r * r && dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
      return bestIdx;
    },
    [clientToWorld],
  );

  const applyZoom = useCallback(
    (deltaMultiplier: number) => {
      if (disabled) return;
      const cam = cameraRef.current;
      const next = Math.min(2.2, Math.max(0.55, cam.targetZoom * deltaMultiplier));
      cam.targetZoom = next;
      if (reduced) {
        cam.zoom = next;
      }
      setZoomPct(Math.round(next * 100));
      redrawRef.current?.();
    },
    [disabled, reduced],
  );

  const resetView = useCallback(() => {
    if (disabled) return;
    const cam = cameraRef.current;
    cam.targetZoom = 1;
    cam.targetPanX = 0;
    cam.targetPanY = 0;
    if (reduced) {
      cam.zoom = 1;
      cam.panX = 0;
      cam.panY = 0;
    }
    setZoomPct(100);
    setSearchQuery("");
    setActiveNodeId(null);
    redrawRef.current?.();
  }, [disabled, reduced, setActiveNodeId]);

  // Main 60fps HiDPI canvas loop
  useEffect(() => {
    if (state !== "ready") return;
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = Math.max(200, wrap.clientWidth || 340);
    let height = Math.max(150, wrap.clientHeight || 220);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = Math.max(200, wrap.clientWidth || 340);
      height = Math.max(150, wrap.clientHeight || 220);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let isLight =
      document.documentElement.getAttribute("data-theme") === "light";

    const draw = (elapsed: number, dt: number, advancePhysics: boolean) => {
      const sim = simRef.current;
      if (!sim) return;

      const drag = dragRef.current;
      if (advancePhysics) {
        stepPhysics(
          sim.simNodes,
          sim.simLinks,
          gravityRef.current,
          drag.mode === "node" ? drag.nodeIdx : -1,
          dt,
        );
      }

      const cam = cameraRef.current;
      const camLerp = reduced ? 1 : Math.min(1, dt * 10);
      cam.zoom += (cam.targetZoom - cam.zoom) * camLerp;
      cam.panX += (cam.targetPanX - cam.panX) * camLerp;
      cam.panY += (cam.targetPanY - cam.panY) * camLerp;

      ctx.clearRect(0, 0, width, height);

      const baseScale = Math.min(width / 540, height / 360);
      const scale = Math.max(0.25, baseScale * cam.zoom);

      const toScreenX = (wx: number) => width * 0.5 + cam.panX + wx * scale;
      const toScreenY = (wy: number) => height * 0.5 + cam.panY + wy * scale;

      const curNodes = nodesRef.current;
      const focusId = hoveredIdRef.current ?? activeIdRef.current;
      const matched = matchedIdsRef.current;
      const hasSearch = matched !== null;

      // Subtle technical grid backdrop
      const gridStep = Math.max(22, 34 * cam.zoom);
      ctx.save();
      ctx.fillStyle = isLight
        ? "rgba(9, 9, 11, 0.08)"
        : "rgba(255, 255, 255, 0.07)";
      const ox = ((width * 0.5 + cam.panX) % gridStep + gridStep) % gridStep;
      const oy = ((height * 0.5 + cam.panY) % gridStep + gridStep) % gridStep;
      for (let gx = ox; gx < width; gx += gridStep) {
        for (let gy = oy; gy < height; gy += gridStep) {
          ctx.fillRect(gx - 0.5, gy - 0.5, 1, 1);
        }
      }
      ctx.restore();

      // Cluster centroid halos when Cluster Gravity is active
      if (gravityRef.current) {
        for (const cid of CLUSTER_ORDER) {
          const meta = CLUSTER_META[cid];
          let sumX = 0;
          let sumY = 0;
          let count = 0;
          for (const sn of sim.simNodes) {
            if (sn.cluster === cid) {
              sumX += sn.x;
              sumY += sn.y;
              count++;
            }
          }
          if (count === 0) continue;
          const meanX = sumX / count;
          const meanY = sumY / count;
          let maxDist = 42;
          for (const sn of sim.simNodes) {
            if (sn.cluster === cid) {
              const d = Math.hypot(sn.x - meanX, sn.y - meanY) + sn.radius + 16;
              if (d > maxDist) maxDist = d;
            }
          }
          const sx = toScreenX(meanX);
          const sy = toScreenY(meanY);
          const sr = maxDist * scale;
          const [r, g, b] = meta.rgb;

          const grad = ctx.createRadialGradient(sx, sy, sr * 0.15, sx, sy, sr);
          grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${isLight ? 0.1 : 0.14})`);
          grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.setLineDash([3, 4]);
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${isLight ? 0.28 : 0.24})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(sx, sy, sr * 0.92, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // Cluster label
          ctx.font = `600 ${Math.max(9, Math.min(11, 10 * scale))}px Inter, sans-serif`;
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${isLight ? 0.85 : 0.78})`;
          ctx.textAlign = "center";
          ctx.fillText(meta.label.toUpperCase(), sx, sy - sr * 0.92 - 5);
        }
      }

      // Draw edges + live traffic pulses
      for (let k = 0; k < sim.simLinks.length; k++) {
        const link = sim.simLinks[k];
        const a = sim.simNodes[link.sourceIdx];
        const b = sim.simNodes[link.targetIdx];
        const nodeA = curNodes[link.sourceIdx];
        const nodeB = curNodes[link.targetIdx];
        if (!nodeA || !nodeB) continue;

        const isFocusLink =
          focusId !== null && (nodeA.id === focusId || nodeB.id === focusId);
        const isSearchLink =
          hasSearch && (matched.has(nodeA.id) || matched.has(nodeB.id));
        const dimmed =
          (focusId !== null && !isFocusLink) ||
          (hasSearch && !isSearchLink);

        const ax = toScreenX(a.x);
        const ay = toScreenY(a.y);
        const bx = toScreenX(b.x);
        const by = toScreenY(b.y);

        const [r, g, bl] = CLUSTER_META[a.cluster].rgb;

        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        if (isFocusLink) {
          ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${isLight ? 0.82 : 0.88})`;
          ctx.lineWidth = Math.max(1.5, 2.2 * Math.min(1.4, cam.zoom));
        } else if (dimmed) {
          ctx.strokeStyle = isLight
            ? "rgba(9, 9, 11, 0.07)"
            : "rgba(255, 255, 255, 0.06)";
          ctx.lineWidth = 0.9;
        } else {
          ctx.strokeStyle = link.sameCluster
            ? `rgba(${r}, ${g}, ${bl}, ${isLight ? 0.34 : 0.32})`
            : isLight
              ? "rgba(9, 9, 11, 0.2)"
              : "rgba(255, 255, 255, 0.18)";
          ctx.lineWidth = Math.max(1, (0.9 + link.trafficGbps * 0.04) * Math.min(1.2, cam.zoom));
        }
        ctx.stroke();

        // Traffic pulse dot along active / highlighted links
        if (!reduced && !dimmed && (isFocusLink || link.trafficGbps >= 10)) {
          const speed = 0.22 + link.trafficGbps * 0.014;
          const t = (elapsed * speed + link.phaseOffset) % 1;
          const px = ax + (bx - ax) * t;
          const py = ay + (by - ay) * t;
          ctx.beginPath();
          ctx.arc(px, py, isFocusLink ? 2.6 : 1.8, 0, Math.PI * 2);
          ctx.fillStyle = isFocusLink
            ? `rgba(${r}, ${g}, ${bl}, 0.96)`
            : isLight
              ? `rgba(${r}, ${g}, ${bl}, 0.68)`
              : "rgba(255, 255, 255, 0.72)";
          ctx.fill();
        }
      }

      // Draw nodes
      const showAllLabels = width >= 460 || cam.zoom >= 1.15;
      for (let i = 0; i < sim.simNodes.length; i++) {
        const sn = sim.simNodes[i];
        const metaNode = curNodes[i];
        if (!metaNode) continue;

        const isSelected = activeIdRef.current === metaNode.id;
        const isHovered = hoveredIdRef.current === metaNode.id;
        const isMatched = hasSearch && matched.has(metaNode.id);
        const isNeighbor =
          focusId !== null &&
          (adjacencyMap.get(focusId)?.has(metaNode.id) ?? false);
        const isDimmed =
          (focusId !== null &&
            focusId !== metaNode.id &&
            !isNeighbor) ||
          (hasSearch && !isMatched);

        const sx = toScreenX(sn.x);
        const sy = toScreenY(sn.y);
        const sr = Math.max(4.5, sn.radius * scale);
        const [r, g, b] = CLUSTER_META[sn.cluster].rgb;

        // Selection / search / hot ring aura
        if (isSelected || isHovered || isMatched) {
          const pulse = reduced ? 1 : 1 + 0.14 * Math.sin(elapsed * 5 + i);
          ctx.beginPath();
          ctx.arc(sx, sy, (sr + 5.5) * pulse, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${isSelected || isMatched ? 0.85 : 0.55})`;
          ctx.lineWidth = isSelected || isMatched ? 2 : 1.4;
          ctx.stroke();
        }

        // Core node circle
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        const fillAlpha = isDimmed ? 0.22 : 0.94;
        ctx.fillStyle = isLight
          ? isSelected || isHovered
            ? `rgba(${r}, ${g}, ${b}, 1)`
            : `rgba(255, 255, 255, ${isDimmed ? 0.45 : 0.96})`
          : isSelected || isHovered
            ? `rgba(${r}, ${g}, ${b}, 1)`
            : `rgba(18, 18, 22, ${isDimmed ? 0.45 : 0.95})`;
        ctx.fill();

        ctx.lineWidth = isSelected || isHovered ? 2.2 : 1.6;
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${fillAlpha})`;
        ctx.stroke();

        // Inner status dot
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(2, sr * 0.36), 0, Math.PI * 2);
        ctx.fillStyle =
          isSelected || isHovered
            ? "#ffffff"
            : metaNode.status === "degraded"
              ? `rgba(245, 158, 11, ${fillAlpha})`
              : `rgba(${r}, ${g}, ${b}, ${fillAlpha})`;
        ctx.fill();

        // Node label
        if (showAllLabels || isSelected || isHovered || isMatched || isNeighbor) {
          ctx.font = `${isSelected || isHovered || isMatched ? "600" : "500"} ${Math.max(
            9,
            Math.min(11.5, 9.5 * Math.sqrt(scale)),
          )}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.textAlign = "center";
          ctx.fillStyle = isDimmed
            ? isLight
              ? "rgba(9, 9, 11, 0.24)"
              : "rgba(255, 255, 255, 0.24)"
            : isLight
              ? "rgba(9, 9, 11, 0.88)"
              : "rgba(250, 250, 252, 0.92)";
          ctx.fillText(metaNode.label, sx, sy + sr + 11);
        }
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

    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      draw((now - start) / 1000, dt, true);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      themeObs.disconnect();
    };
  }, [adjacencyMap, isInView, reduced, state]);

  // Pointer handlers (drag node with spring tension, pan canvas, hover & click)
  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLCanvasElement>) => {
      if (disabled) return;
      const hitIdx = hitTestNode(e.clientX, e.clientY);
      e.currentTarget.setPointerCapture(e.pointerId);
      if (hitIdx >= 0) {
        dragRef.current = {
          mode: "node",
          pointerId: e.pointerId,
          nodeIdx: hitIdx,
          startClientX: e.clientX,
          startClientY: e.clientY,
          lastClientX: e.clientX,
          lastClientY: e.clientY,
          moved: false,
        };
        setIsDraggingNode(true);
      } else {
        dragRef.current = {
          mode: "pan",
          pointerId: e.pointerId,
          nodeIdx: -1,
          startClientX: e.clientX,
          startClientY: e.clientY,
          lastClientX: e.clientX,
          lastClientY: e.clientY,
          moved: false,
        };
      }
    },
    [disabled, hitTestNode],
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      const sim = simRef.current;

      if (drag.mode === "node" && sim && drag.nodeIdx >= 0) {
        const movedDist = Math.hypot(
          e.clientX - drag.startClientX,
          e.clientY - drag.startClientY,
        );
        if (movedDist > 3) drag.moved = true;

        const { wx, wy } = clientToWorld(e.clientX, e.clientY);
        const node = sim.simNodes[drag.nodeIdx];
        if (node) {
          node.x = Math.max(-280, Math.min(280, wx));
          node.y = Math.max(-190, Math.min(190, wy));
          node.vx = 0;
          node.vy = 0;
          if (reduced) {
            // Pull neighbors slightly even in reduced-motion mode
            for (let s = 0; s < 4; s++) {
              stepPhysics(
                sim.simNodes,
                sim.simLinks,
                gravityRef.current,
                drag.nodeIdx,
                1 / 60,
              );
            }
            redrawRef.current?.();
          }
        }
        drag.lastClientX = e.clientX;
        drag.lastClientY = e.clientY;
        return;
      }

      if (drag.mode === "pan") {
        const dx = e.clientX - drag.lastClientX;
        const dy = e.clientY - drag.lastClientY;
        if (
          Math.hypot(
            e.clientX - drag.startClientX,
            e.clientY - drag.startClientY,
          ) > 3
        ) {
          drag.moved = true;
        }
        cameraRef.current.targetPanX = Math.max(
          -220,
          Math.min(220, cameraRef.current.targetPanX + dx),
        );
        cameraRef.current.targetPanY = Math.max(
          -160,
          Math.min(160, cameraRef.current.targetPanY + dy),
        );
        if (reduced) {
          cameraRef.current.panX = cameraRef.current.targetPanX;
          cameraRef.current.panY = cameraRef.current.targetPanY;
          redrawRef.current?.();
        }
        drag.lastClientX = e.clientX;
        drag.lastClientY = e.clientY;
        return;
      }

      // Hover hit-test
      const hitIdx = hitTestNode(e.clientX, e.clientY);
      const nextHover = hitIdx >= 0 ? (nodes[hitIdx]?.id ?? null) : null;
      setHoveredNodeId((prev) => (prev === nextHover ? prev : nextHover));
    },
    [clientToWorld, hitTestNode, nodes, reduced],
  );

  const handlePointerUp = useCallback(
    (e: PointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      if (drag.mode === "none") return;

      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }

      if (drag.mode === "node" && !drag.moved && drag.nodeIdx >= 0) {
        const clickedId = nodes[drag.nodeIdx]?.id ?? null;
        setActiveNodeId((prev) => (prev === clickedId ? null : clickedId));
      } else if (drag.mode === "pan" && !drag.moved) {
        setActiveNodeId(null);
      }

      dragRef.current = {
        mode: "none",
        pointerId: -1,
        nodeIdx: -1,
        startClientX: 0,
        startClientY: 0,
        lastClientX: 0,
        lastClientY: 0,
        moved: false,
      };
      setIsDraggingNode(false);
    },
    [nodes, setActiveNodeId],
  );

  const handleCanvasKeyDown = useCallback(
    (e: KeyboardEvent<HTMLCanvasElement>) => {
      if (disabled || nodes.length === 0) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        const curIdx = nodes.findIndex((n) => n.id === activeNodeId);
        const nextIdx = (curIdx + 1) % nodes.length;
        setActiveNodeId(nodes[nextIdx].id);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        const curIdx = nodes.findIndex((n) => n.id === activeNodeId);
        const nextIdx = curIdx <= 0 ? nodes.length - 1 : curIdx - 1;
        setActiveNodeId(nodes[nextIdx].id);
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        applyZoom(1.18);
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        applyZoom(1 / 1.18);
      } else if (e.key === "0") {
        e.preventDefault();
        resetView();
      } else if (e.key.toLowerCase() === "g") {
        e.preventDefault();
        setGravityEnabled((prev) => !prev);
      } else if (e.key === "Escape") {
        setActiveNodeId(null);
      }
    },
    [
      activeNodeId,
      applyZoom,
      disabled,
      nodes,
      resetView,
      setActiveNodeId,
      setGravityEnabled,
    ],
  );

  if (state !== "ready" || nodes.length === 0) {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state === "ready" ? "empty" : state}
          title={
            state === "loading"
              ? "Computing cluster force layout…"
              : state === "error"
                ? "Service topology stream offline"
                : "No network nodes available"
          }
          detail={
            state === "error"
              ? "Telemetry mesh failed to return active service edges. Retry to reconnect."
              : state === "empty"
                ? "Provide service nodes and traffic links to visualize topology clusters."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const inspectedId = hoveredNodeId ?? activeNodeId;
  const inspectedNode = inspectedId
    ? (nodes.find((n) => n.id === inspectedId) ?? null)
    : null;
  const inspectedNeighbors = inspectedNode
    ? (adjacencyMap.get(inspectedNode.id)?.size ?? 0)
    : 0;

  return (
    <ProShell
      className={`@container flex h-full min-h-[236px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      <div ref={shellRef} className="flex min-h-0 flex-1 flex-col">
        {/* Top Toolbar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border)] bg-[var(--surface-2)]/75 px-2.5 py-1.5 @[480px]:px-3 @[480px]:py-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
              <Network size={13} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[11.5px] font-semibold tracking-tight text-[var(--fg)] @[480px]:text-[12px]">
                {title}
              </h3>
              <p className="hidden truncate font-mono text-[9.5px] text-[var(--muted)] @[440px]:block">
                {nodes.length} services · {links.length} links · Drag nodes to pull mesh
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Search Input */}
            <div className="relative flex items-center">
              <Search
                size={11}
                aria-hidden="true"
                className="pointer-events-none absolute left-2 text-[var(--muted)]"
              />
              <input
                type="search"
                value={searchQuery}
                disabled={disabled}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find node…"
                aria-label="Search service nodes"
                className="h-6 w-[92px] rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-6 pr-2 text-[10.5px] text-[var(--fg)] placeholder:text-[var(--muted)] transition focus:w-[126px] focus:border-[var(--accent)] @[480px]:w-[124px] @[480px]:focus:w-[152px] disabled:cursor-not-allowed"
              />
            </div>

            {/* Cluster Gravity Toggle */}
            <button
              type="button"
              aria-pressed={gravityEnabled}
              disabled={disabled}
              onClick={() => setGravityEnabled((prev) => !prev)}
              className={`inline-flex h-6 items-center gap-1 rounded-lg border px-2 text-[10px] font-medium transition-colors ${
                gravityEnabled
                  ? "border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--border-hi)] hover:text-[var(--fg-2)]"
              } disabled:cursor-not-allowed`}
            >
              <Magnet size={11} aria-hidden="true" />
              <span className="hidden @[390px]:inline">Cluster Gravity</span>
              <span className="@[390px]:hidden">Gravity</span>
            </button>

            {/* Zoom Controls */}
            <div
              role="group"
              aria-label="Graph zoom controls"
              className="inline-flex h-6 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5"
            >
              <button
                type="button"
                disabled={disabled}
                onClick={() => applyZoom(1 / 1.18)}
                aria-label="Zoom out"
                title="Zoom out (-)"
                className="flex h-5 w-5 items-center justify-center rounded-md text-[var(--fg-2)] transition hover:bg-[var(--surface-2)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
              >
                <ZoomOut size={11} aria-hidden="true" />
              </button>
              <span className="hidden px-1 font-mono text-[9.5px] tabular-nums text-[var(--muted)] @[520px]:inline">
                {zoomPct}%
              </span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => applyZoom(1.18)}
                aria-label="Zoom in"
                title="Zoom in (+)"
                className="flex h-5 w-5 items-center justify-center rounded-md text-[var(--fg-2)] transition hover:bg-[var(--surface-2)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
              >
                <ZoomIn size={11} aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={resetView}
                aria-label="Reset graph view"
                title="Reset view (0)"
                className="flex h-5 w-5 items-center justify-center rounded-md text-[var(--fg-2)] transition hover:bg-[var(--surface-2)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
              >
                <Maximize2 size={10} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Canvas Stage */}
        <div
          ref={canvasWrapRef}
          className="relative min-h-[168px] flex-1 overflow-hidden bg-[var(--canvas)]/35"
        >
          <canvas
            ref={canvasRef}
            tabIndex={disabled ? -1 : 0}
            role="application"
            aria-label={`Force-directed network graph with ${nodes.length} nodes across Edge, Core, and Data clusters. Use Left and Right arrow keys to cycle nodes, plus and minus to zoom, G to toggle cluster gravity.`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => setHoveredNodeId(null)}
            onKeyDown={handleCanvasKeyDown}
            className={`block h-full w-full touch-none select-none ${
              isDraggingNode
                ? "cursor-grabbing"
                : hoveredNodeId
                  ? "cursor-grab"
                  : "cursor-default"
            }`}
          />

          {/* Cluster Legend Pills (Top-Left) */}
          <div className="pointer-events-none absolute left-2 top-2 flex flex-wrap items-center gap-1">
            {CLUSTER_ORDER.map((cid) => {
              const meta = CLUSTER_META[cid];
              const count = nodes.filter((n) => n.cluster === cid).length;
              return (
                <span
                  key={cid}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)]/85 px-2 py-0.5 text-[9.5px] font-medium text-[var(--fg-2)] backdrop-blur-xs"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: meta.hex }}
                  />
                  <span>{meta.label}</span>
                  <span className="font-mono text-[var(--muted)]">{count}</span>
                </span>
              );
            })}
            {matchedIds !== null && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[var(--accent)] backdrop-blur-xs">
                {matchedIds.size} match{matchedIds.size === 1 ? "" : "es"}
              </span>
            )}
          </div>

          {/* Hover / Click Inspector Chip (Bottom-Left) */}
          <AnimatePresence>
            {inspectedNode && (
              <motion.div
                key={inspectedNode.id}
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.96 }}
                transition={snappy}
                role="status"
                aria-live="polite"
                className="absolute bottom-2 left-2 right-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hi)] bg-[var(--surface)]/92 px-2.5 py-1.5 shadow-lg backdrop-blur-md @[440px]:right-auto @[440px]:min-w-[260px]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: CLUSTER_META[inspectedNode.cluster].hex,
                    }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-mono text-[11px] font-semibold text-[var(--fg)]">
                        {inspectedNode.label}
                      </span>
                      <span
                        className="rounded-md px-1.5 py-0.25 text-[9px] font-semibold uppercase"
                        style={{
                          color: `color-mix(in srgb, ${CLUSTER_META[inspectedNode.cluster].hex} 75%, var(--fg))`,
                          backgroundColor: `color-mix(in srgb, ${CLUSTER_META[inspectedNode.cluster].hex} 14%, transparent)`,
                        }}
                      >
                        {CLUSTER_META[inspectedNode.cluster].label}
                      </span>
                    </div>
                    <p className="truncate text-[10px] text-[var(--muted)]">
                      {inspectedNode.role}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 font-mono text-[10px] tabular-nums">
                  <div className="flex items-center gap-1 text-[var(--fg-2)]">
                    <Activity size={10} className="text-[var(--accent)]" aria-hidden="true" />
                    <span>{(inspectedNode.rps / 1000).toFixed(1)}k/s</span>
                  </div>
                  <span className="text-[var(--muted)]">
                    p99 {inspectedNode.latencyMs}ms
                  </span>
                  <span className="hidden text-[var(--muted)] @[440px]:inline">
                    {inspectedNeighbors} peers
                  </span>
                  {activeNodeId === inspectedNode.id && (
                    <button
                      type="button"
                      onClick={() => setActiveNodeId(null)}
                      aria-label="Clear selected node"
                      className="flex h-4 w-4 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
                    >
                      <X size={10} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </ProShell>
  );
}

export default ProForceClusterGraph;
