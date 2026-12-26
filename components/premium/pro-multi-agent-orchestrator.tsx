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
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Compass,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Search,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import {
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type AgentNodeId = "planner" | "researcher" | "coder" | "critic";
export type AgentStatus = "idle" | "running" | "done" | "error";
export type OrchestratorState = "ready" | "loading" | "empty" | "error";

export interface AgentToolCall {
  id: string;
  tool: string;
  summary: string;
  latencyMs: number;
  status: "ok" | "running" | "error";
}

export interface AgentNode {
  id: AgentNodeId;
  name: string;
  role: string;
  /** Normalized horizontal coordinate [0.12 .. 0.88] */
  nx: number;
  /** Normalized vertical coordinate [0.2 .. 0.82] */
  ny: number;
  status: AgentStatus;
  latencyMs: number;
  toolCalls: AgentToolCall[];
}

export interface AgentEdge {
  id: string;
  from: AgentNodeId;
  to: AgentNodeId;
  kind: "primary" | "reroute";
  label?: string;
}

export interface ProMultiAgentOrchestratorProps {
  initialNodes?: AgentNode[];
  selectedAgentId?: AgentNodeId;
  defaultSelectedAgentId?: AgentNodeId;
  onSelectAgent?: (id: AgentNodeId) => void;
  injectFailure?: boolean;
  defaultInjectFailure?: boolean;
  onInjectFailureChange?: (injected: boolean) => void;
  autoPlay?: boolean;
  state?: OrchestratorState;
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const DEFAULT_NODES: AgentNode[] = [
  {
    id: "planner",
    name: "Planner",
    role: "Spec DAG",
    nx: 0.14,
    ny: 0.5,
    status: "done",
    latencyMs: 142,
    toolCalls: [
      {
        id: "t1",
        tool: "decompose_spec",
        summary: "Split invoice sync into 3 stages",
        latencyMs: 84,
        status: "ok",
      },
      {
        id: "t2",
        tool: "assign_budget",
        summary: "Allocated 16k tokens across 4 agents",
        latencyMs: 58,
        status: "ok",
      },
    ],
  },
  {
    id: "researcher",
    name: "Researcher",
    role: "RAG & Docs",
    nx: 0.42,
    ny: 0.25,
    status: "done",
    latencyMs: 268,
    toolCalls: [
      {
        id: "t3",
        tool: "vector_search",
        summary: "Retrieved 6 Stripe webhook specs",
        latencyMs: 164,
        status: "ok",
      },
      {
        id: "t4",
        tool: "schema_inspect",
        summary: "Verified ledger_entries columns",
        latencyMs: 104,
        status: "ok",
      },
    ],
  },
  {
    id: "coder",
    name: "Coder",
    role: "Patch Gen",
    nx: 0.62,
    ny: 0.66,
    status: "running",
    latencyMs: 418,
    toolCalls: [
      {
        id: "t5",
        tool: "ast_patch",
        summary: "Edited webhook-handler.ts (+42 / -9)",
        latencyMs: 290,
        status: "ok",
      },
      {
        id: "t6",
        tool: "run_unit_tests",
        summary: "Executing 14 idempotency assertions",
        latencyMs: 128,
        status: "running",
      },
    ],
  },
  {
    id: "critic",
    name: "Critic",
    role: "Verifier",
    nx: 0.86,
    ny: 0.42,
    status: "idle",
    latencyMs: 194,
    toolCalls: [
      {
        id: "t7",
        tool: "audit_invariants",
        summary: "Checks SQL locking & signature TTL",
        latencyMs: 112,
        status: "ok",
      },
      {
        id: "t8",
        tool: "policy_gate",
        summary: "Awaiting final Coder test artifact",
        latencyMs: 82,
        status: "ok",
      },
    ],
  },
];

const EDGES: readonly AgentEdge[] = [
  { id: "e-p-r", from: "planner", to: "researcher", kind: "primary" },
  { id: "e-p-c", from: "planner", to: "coder", kind: "primary" },
  { id: "e-r-c", from: "researcher", to: "coder", kind: "primary" },
  { id: "e-c-k", from: "coder", to: "critic", kind: "primary" },
  {
    id: "e-k-c-retry",
    from: "critic",
    to: "coder",
    kind: "reroute",
    label: "Reroute fix",
  },
];

const STATUS_CYCLE: readonly AgentStatus[] = ["idle", "running", "done", "error"];

interface CubicCurve {
  x0: number;
  y0: number;
  cx1: number;
  cy1: number;
  cx2: number;
  cy2: number;
  x3: number;
  y3: number;
  d: string;
}

function buildCubic(
  from: { x: number; y: number },
  to: { x: number; y: number },
  isReroute: boolean,
): CubicCurve {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (isReroute) {
    // Dramatic arc looping below/above so reroute is unmistakably distinct from Coder -> Critic
    const sag = Math.max(46, Math.abs(dx) * 0.42);
    const cx1 = from.x + dx * 0.25;
    const cy1 = Math.max(from.y, to.y) + sag;
    const cx2 = from.x + dx * 0.75;
    const cy2 = Math.max(from.y, to.y) + sag;
    return {
      x0: from.x,
      y0: from.y,
      cx1,
      cy1,
      cx2,
      cy2,
      x3: to.x,
      y3: to.y,
      d: `M ${from.x} ${from.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${to.x} ${to.y}`,
    };
  }
  const bend = Math.max(36, Math.abs(dx) * 0.44);
  const cx1 = from.x + (dx >= 0 ? bend : -bend);
  const cy1 = from.y + dy * 0.08;
  const cx2 = to.x - (dx >= 0 ? bend : -bend);
  const cy2 = to.y - dy * 0.08;
  return {
    x0: from.x,
    y0: from.y,
    cx1,
    cy1,
    cx2,
    cy2,
    x3: to.x,
    y3: to.y,
    d: `M ${from.x} ${from.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${to.x} ${to.y}`,
  };
}

function evalCubic(c: CubicCurve, t: number): { x: number; y: number } {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  const x =
    uu * u * c.x0 +
    3 * uu * t * c.cx1 +
    3 * u * tt * c.cx2 +
    tt * t * c.x3;
  const y =
    uu * u * c.y0 +
    3 * uu * t * c.cy1 +
    3 * u * tt * c.cy2 +
    tt * t * c.y3;
  return { x, y };
}

function getAgentIcon(id: AgentNodeId) {
  switch (id) {
    case "planner":
      return Compass;
    case "researcher":
      return Search;
    case "coder":
      return Code2;
    case "critic":
      return ShieldAlert;
  }
}

function getStatusVisual(status: AgentStatus) {
  switch (status) {
    case "done":
      return {
        label: "Done",
        dot: "#10b981",
        text: "color-mix(in srgb, #10b981 72%, var(--fg))",
        bg: "color-mix(in srgb, #10b981 13%, transparent)",
        border: "color-mix(in srgb, #10b981 30%, transparent)",
      };
    case "running":
      return {
        label: "Running",
        dot: "var(--accent)",
        text: "color-mix(in srgb, var(--accent) 82%, var(--fg))",
        bg: "var(--accent-soft)",
        border: "color-mix(in srgb, var(--accent) 36%, transparent)",
      };
    case "error":
      return {
        label: "Error",
        dot: "#ef4444",
        text: "color-mix(in srgb, #ef4444 74%, var(--fg))",
        bg: "color-mix(in srgb, #ef4444 13%, transparent)",
        border: "color-mix(in srgb, #ef4444 34%, transparent)",
      };
    default:
      return {
        label: "Idle",
        dot: "var(--muted)",
        text: "var(--muted)",
        bg: "var(--surface-3)",
        border: "var(--border)",
      };
  }
}

export function ProMultiAgentOrchestrator({
  initialNodes,
  selectedAgentId,
  defaultSelectedAgentId = "coder",
  onSelectAgent,
  injectFailure,
  defaultInjectFailure = false,
  onInjectFailureChange,
  autoPlay = true,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProMultiAgentOrchestratorProps) {
  const { spring, reduced } = useProMotion();
  const rootRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const inView = useInViewActive(rootRef);

  const [internalState, setInternalState] = useState<OrchestratorState | null>(
    null,
  );
  const effectiveState = internalState ?? state;

  const [nodes, setNodes] = useState<AgentNode[]>(() =>
    initialNodes ? initialNodes : DEFAULT_NODES,
  );
  const [selectedId, setSelectedId] = useControllable<AgentNodeId>(
    selectedAgentId,
    defaultSelectedAgentId,
    onSelectAgent,
  );
  const [failureInjected, setFailureInjected] = useControllable<boolean>(
    injectFailure,
    defaultInjectFailure,
    onInjectFailureChange,
  );

  const [playing, setPlaying] = useState(autoPlay);
  const [drawerExpanded, setDrawerExpanded] = useState(false);
  const [hasMoved, setHasMoved] = useState(false);
  const [stageSize, setStageSize] = useState({ width: 520, height: 156 });
  const [draggingId, setDraggingId] = useState<AgentNodeId | null>(null);

  const dragMetaRef = useRef<{
    id: AgentNodeId;
    startClientX: number;
    startClientY: number;
    origNx: number;
    origNy: number;
    moved: boolean;
  } | null>(null);

  // Refs for 60fps SVG pulse dots without React re-renders per frame
  const pulseRefs = useRef<Record<string, SVGCircleElement | null>>({});
  const haloRefs = useRef<Record<string, SVGCircleElement | null>>({});
  const curvesRef = useRef<Record<string, CubicCurve>>({});

  // Measure graph stage precisely
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setStageSize({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [effectiveState]);

  // Derived visual nodes incorporating failure-injection overlay
  const displayNodes = useMemo(() => {
    return nodes.map((node) => {
      if (!failureInjected) return node;
      if (node.id === "critic") {
        return {
          ...node,
          status: "error" as AgentStatus,
          latencyMs: 312,
          toolCalls: [
            {
              id: "t-err-1",
              tool: "audit_invariants",
              summary: "Detected race on missing unique index",
              latencyMs: 198,
              status: "error" as const,
            },
            {
              id: "t-err-2",
              tool: "reroute_handoff",
              summary: "Dispatched patch directive back to Coder",
              latencyMs: 114,
              status: "ok" as const,
            },
          ],
        };
      }
      if (node.id === "coder") {
        return {
          ...node,
          status: "running" as AgentStatus,
          toolCalls: [
            {
              id: "t-fix-1",
              tool: "apply_critic_fix",
              summary: "Adding UNIQUE (tenant_id, idem_key)",
              latencyMs: 224,
              status: "running" as const,
            },
            ...node.toolCalls.slice(0, 1),
          ],
        };
      }
      return node;
    });
  }, [nodes, failureInjected]);

  const nodeMap = useMemo(() => {
    const map: Record<AgentNodeId, AgentNode> = {
      planner: displayNodes[0],
      researcher: displayNodes[1],
      coder: displayNodes[2],
      critic: displayNodes[3],
    };
    for (const n of displayNodes) {
      map[n.id] = n;
    }
    return map;
  }, [displayNodes]);

  // Compute cubic Bezier curves in exact stage pixels
  const edgeGeometries = useMemo(() => {
    const geometries: Record<string, CubicCurve> = {};
    for (const edge of EDGES) {
      const a = nodeMap[edge.from];
      const b = nodeMap[edge.to];
      if (!a || !b) continue;
      geometries[edge.id] = buildCubic(
        { x: a.nx * stageSize.width, y: a.ny * stageSize.height },
        { x: b.nx * stageSize.width, y: b.ny * stageSize.height },
        edge.kind === "reroute",
      );
    }
    return geometries;
  }, [nodeMap, stageSize]);

  useEffect(() => {
    curvesRef.current = edgeGeometries;
  }, [edgeGeometries]);

  // Animated simulation step cycling statuses gently when playing & not failure-injected
  useEffect(() => {
    if (!playing || disabled || !inView || effectiveState !== "ready") return;
    if (failureInjected) return;

    const order: AgentNodeId[] = ["planner", "researcher", "coder", "critic"];
    let step = 2; // Starts with Coder running
    const interval = window.setInterval(() => {
      step = (step + 1) % order.length;
      const activeAgent = order[step];
      setNodes((curr) =>
        curr.map((n) => {
          const idx = order.indexOf(n.id);
          if (n.id === activeAgent) {
            return { ...n, status: "running" };
          }
          if (idx < step) {
            return { ...n, status: "done" };
          }
          return { ...n, status: "idle" };
        }),
      );
    }, 2400);

    return () => window.clearInterval(interval);
  }, [playing, disabled, inView, effectiveState, failureInjected]);

  // 60fps SVG packet travel along active cubic Bezier handoffs
  useEffect(() => {
    if (
      !playing ||
      disabled ||
      reduced ||
      !inView ||
      effectiveState !== "ready"
    ) {
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const frame = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;
      for (let i = 0; i < EDGES.length; i += 1) {
        const edge = EDGES[i];
        const curve = curvesRef.current[edge.id];
        const dot = pulseRefs.current[edge.id];
        const halo = haloRefs.current[edge.id];
        if (!curve || !dot || !halo) continue;

        const speed = edge.kind === "reroute" ? 0.62 : 0.42;
        const t = (elapsedSec * speed + i * 0.23) % 1;
        const pt = evalCubic(curve, t);
        dot.setAttribute("cx", pt.x.toFixed(1));
        dot.setAttribute("cy", pt.y.toFixed(1));
        halo.setAttribute("cx", pt.x.toFixed(1));
        halo.setAttribute("cy", pt.y.toFixed(1));
      }
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing, disabled, reduced, inView, effectiveState]);

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLButtonElement>, node: AgentNode) => {
      if (disabled) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setDraggingId(node.id);
      dragMetaRef.current = {
        id: node.id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        origNx: node.nx,
        origNy: node.ny,
        moved: false,
      };
    },
    [disabled],
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      const meta = dragMetaRef.current;
      if (!meta || disabled) return;
      const dx = e.clientX - meta.startClientX;
      const dy = e.clientY - meta.startClientY;
      if (!meta.moved && Math.hypot(dx, dy) < 4) return;
      meta.moved = true;
      setHasMoved(true);

      const nextNx = Math.min(
        0.88,
        Math.max(0.12, meta.origNx + dx / Math.max(120, stageSize.width)),
      );
      const nextNy = Math.min(
        0.82,
        Math.max(0.18, meta.origNy + dy / Math.max(100, stageSize.height)),
      );

      setNodes((curr) =>
        curr.map((n) =>
          n.id === meta.id ? { ...n, nx: nextNx, ny: nextNy } : n,
        ),
      );
    },
    [disabled, stageSize.width, stageSize.height],
  );

  const handlePointerUp = useCallback(
    (e: PointerEvent<HTMLButtonElement>, node: AgentNode) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      const meta = dragMetaRef.current;
      dragMetaRef.current = null;
      setDraggingId(null);
      if (!meta || !meta.moved) {
        setSelectedId(node.id);
      }
    },
    [setSelectedId],
  );

  const handleNodeKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, node: AgentNode) => {
      if (disabled) return;
      const step = 0.04;
      let dnx = 0;
      let dny = 0;
      if (e.key === "ArrowLeft") dnx = -step;
      else if (e.key === "ArrowRight") dnx = step;
      else if (e.key === "ArrowUp") dny = -step;
      else if (e.key === "ArrowDown") dny = step;
      else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setSelectedId(node.id);
        return;
      } else {
        return;
      }

      e.preventDefault();
      setHasMoved(true);
      setNodes((curr) =>
        curr.map((n) =>
          n.id === node.id
            ? {
                ...n,
                nx: Math.min(0.88, Math.max(0.12, n.nx + dnx)),
                ny: Math.min(0.82, Math.max(0.18, n.ny + dny)),
              }
            : n,
        ),
      );
    },
    [disabled, setSelectedId],
  );

  const cycleAgentStatus = useCallback(
    (id: AgentNodeId) => {
      if (disabled) return;
      if (failureInjected) {
        setFailureInjected(false);
      }
      setPlaying(false);
      setNodes((curr) =>
        curr.map((n) => {
          if (n.id !== id) return n;
          const idx = STATUS_CYCLE.indexOf(n.status);
          const nextStatus = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
          return { ...n, status: nextStatus };
        }),
      );
    },
    [disabled, failureInjected, setFailureInjected],
  );

  const handleToggleFailure = useCallback(() => {
    if (disabled) return;
    setFailureInjected((prev) => {
      const next = !prev;
      if (next) {
        setSelectedId("critic");
      }
      return next;
    });
  }, [disabled, setFailureInjected, setSelectedId]);

  const handleResetLayout = useCallback(() => {
    setNodes(DEFAULT_NODES);
    setHasMoved(false);
    setFailureInjected(false);
  }, [setFailureInjected]);

  const handleRetryInternal = useCallback(() => {
    if (onRetry) {
      onRetry();
    } else {
      setInternalState("ready");
    }
  }, [onRetry]);

  const selectedNode = nodeMap[selectedId] ?? displayNodes[0];
  const selectedVisual = getStatusVisual(selectedNode.status);

  return (
    <section
      ref={rootRef}
      aria-label="Multi-agent orchestration graph"
      data-disabled={disabled ? "true" : undefined}
      className={`@container flex h-full w-full max-w-full flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Top Orchestration Controls */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-3)]"
            style={{ color: "color-mix(in srgb, var(--accent) 82%, var(--fg))" }}
          >
            <Bot size={11} />
          </span>
          <span className="truncate text-[11.5px] font-semibold tracking-tight text-[var(--fg)]">
            Agent DAG
          </span>
          {failureInjected && (
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 font-mono text-[9.5px] font-medium"
              style={{
                borderColor: "color-mix(in srgb, #ef4444 35%, transparent)",
                background: "color-mix(in srgb, #ef4444 13%, transparent)",
                color: "color-mix(in srgb, #ef4444 74%, var(--fg))",
              }}
            >
              Critic &rarr; Coder
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            disabled={disabled || effectiveState !== "ready"}
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause agent simulation" : "Play agent simulation"}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[10.5px] font-medium text-[var(--fg)] transition hover:border-[var(--border-hi)] disabled:opacity-45"
          >
            {playing ? <Pause size={10} /> : <Play size={10} />}
            <span>{playing ? "Pause" : "Play"}</span>
          </button>

          <button
            type="button"
            disabled={disabled || effectiveState !== "ready"}
            aria-pressed={failureInjected}
            onClick={handleToggleFailure}
            className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-medium transition disabled:opacity-45"
            style={
              failureInjected
                ? {
                    borderColor: "color-mix(in srgb, #ef4444 45%, transparent)",
                    background: "color-mix(in srgb, #ef4444 16%, transparent)",
                    color: "color-mix(in srgb, #ef4444 74%, var(--fg))",
                  }
                : {
                    borderColor: "var(--border)",
                    background: "var(--surface)",
                    color: "var(--fg-2)",
                  }
            }
          >
            <AlertTriangle size={10} />
            <span className="hidden @xs:inline">Inject Failure</span>
            <span className="@xs:hidden">Fault</span>
          </button>

          {hasMoved && (
            <button
              type="button"
              disabled={disabled}
              onClick={handleResetLayout}
              aria-label="Reset node positions"
              className="inline-flex items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--muted)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
            >
              <RotateCcw size={10} />
            </button>
          )}
        </div>
      </header>

      {/* Main Canvas or State View */}
      {effectiveState !== "ready" ? (
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <ProStateView
            kind={effectiveState}
            title={
              effectiveState === "loading"
                ? "Bootstrapping agent topology"
                : effectiveState === "empty"
                  ? "No active agents"
                  : "Orchestrator heartbeat lost"
            }
            detail={
              effectiveState === "error"
                ? "Control plane stopped receiving worker heartbeats. Retry to reattach."
                : effectiveState === "empty"
                  ? "Attach at least two specialist agents to form an execution graph."
                  : undefined
            }
            onRetry={
              effectiveState === "error" || effectiveState === "empty"
                ? handleRetryInternal
                : undefined
            }
          />
        </div>
      ) : (
        <>
          {/* Interactive SVG + Draggable DOM Node Stage */}
          <div
            ref={stageRef}
            className="dot-grid-bg relative min-h-[126px] flex-1 select-none overflow-hidden bg-[var(--canvas)]/45"
          >
            <svg
              aria-hidden="true"
              width={stageSize.width}
              height={stageSize.height}
              viewBox={`0 0 ${stageSize.width} ${stageSize.height}`}
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {EDGES.map((edge) => {
                const curve = edgeGeometries[edge.id];
                if (!curve) return null;
                const isReroute = edge.kind === "reroute";
                const isRerouteVisible = isReroute && failureInjected;
                if (isReroute && !failureInjected) {
                  return (
                    <path
                      key={edge.id}
                      d={curve.d}
                      fill="none"
                      stroke="var(--border)"
                      strokeWidth={1}
                      strokeDasharray="3 4"
                      opacity={0.4}
                    />
                  );
                }

                const fromStatus = nodeMap[edge.from]?.status;
                const toStatus = nodeMap[edge.to]?.status;
                const activeEdge =
                  isRerouteVisible ||
                  fromStatus === "done" ||
                  fromStatus === "running" ||
                  toStatus === "running";

                const strokeColor = isRerouteVisible
                  ? "#ef4444"
                  : activeEdge
                    ? "var(--accent)"
                    : "var(--border-hi)";

                const midPt = evalCubic(curve, 0.5);

                return (
                  <g key={edge.id}>
                    <path
                      d={curve.d}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={isRerouteVisible ? 1.8 : activeEdge ? 1.5 : 1.15}
                      strokeDasharray={isRerouteVisible ? "5 3" : undefined}
                      strokeOpacity={isRerouteVisible ? 0.9 : activeEdge ? 0.62 : 0.45}
                    />
                    {activeEdge && !reduced && (
                      <>
                        <circle
                          ref={(el) => {
                            haloRefs.current[edge.id] = el;
                          }}
                          cx={midPt.x}
                          cy={midPt.y}
                          r={isRerouteVisible ? 6.5 : 5.5}
                          fill={strokeColor}
                          fillOpacity={0.24}
                        />
                        <circle
                          ref={(el) => {
                            pulseRefs.current[edge.id] = el;
                          }}
                          cx={midPt.x}
                          cy={midPt.y}
                          r={isRerouteVisible ? 2.8 : 2.3}
                          fill={strokeColor}
                        />
                      </>
                    )}
                    {isRerouteVisible && edge.label && (
                      <g transform={`translate(${midPt.x}, ${Math.min(stageSize.height - 10, midPt.y - 4)})`}>
                        <rect
                          x={-31}
                          y={-9}
                          width={62}
                          height={15}
                          rx={7}
                          fill="var(--surface)"
                          stroke="#ef4444"
                          strokeOpacity={0.5}
                          strokeWidth={1}
                        />
                        <text
                          textAnchor="middle"
                          y={2}
                          fontSize={8.5}
                          fontFamily="var(--font-mono)"
                          fill="color-mix(in srgb, #ef4444 76%, var(--fg))"
                        >
                          {edge.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Draggable Agent Nodes */}
            {displayNodes.map((node) => {
              const Icon = getAgentIcon(node.id);
              const vis = getStatusVisual(node.status);
              const isSelected = selectedId === node.id;
              const isDragging = draggingId === node.id;

              return (
                <button
                  key={node.id}
                  type="button"
                  disabled={disabled}
                  aria-label={`${node.name} agent, status ${vis.label}, ${node.latencyMs}ms. Drag or use arrow keys to move.`}
                  aria-pressed={isSelected}
                  aria-roledescription="draggable agent node"
                  onPointerDown={(e) => handlePointerDown(e, node)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={(e) => handlePointerUp(e, node)}
                  onKeyDown={(e) => handleNodeKeyDown(e, node)}
                  style={{
                    left: `${node.nx * 100}%`,
                    top: `${node.ny * 100}%`,
                    transform: `translate(-50%, -50%) scale(${isDragging ? 1.04 : 1})`,
                    borderColor: isSelected ? vis.border : "var(--border)",
                    boxShadow: isSelected
                      ? `0 0 0 1px ${vis.border}, 0 8px 20px -8px rgba(0,0,0,0.45)`
                      : "0 4px 12px -6px rgba(0,0,0,0.35)",
                  }}
                  className={`absolute flex touch-none items-center gap-1.5 rounded-xl border bg-[var(--surface)] px-2 py-1.5 text-left transition-shadow ${
                    isDragging ? "z-20 cursor-grabbing" : "z-10 cursor-grab"
                  }`}
                >
                  <span
                    className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border"
                    style={{
                      background: vis.bg,
                      borderColor: vis.border,
                      color: vis.text,
                    }}
                  >
                    {node.status === "running" && !reduced ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <Icon size={11} />
                    )}
                  </span>
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate text-[10.5px] font-semibold text-[var(--fg)]">
                      {node.name}
                    </span>
                    <span className="flex items-center gap-1 font-mono text-[9px] text-[var(--muted)]">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ background: vis.dot }}
                      />
                      <span>{vis.label}</span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bottom Inspector Drawer */}
          <div className="shrink-0 border-t border-[var(--border)] bg-[var(--surface-2)]/85">
            <div className="flex items-center justify-between gap-2 px-3 py-1.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <Wrench size={10} className="shrink-0 text-[var(--muted)]" />
                <span className="truncate text-[11px] font-semibold text-[var(--fg)]">
                  {selectedNode.name}
                </span>
                <span className="hidden text-[10px] text-[var(--muted)] @xs:inline">
                  {selectedNode.role}
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => cycleAgentStatus(selectedNode.id)}
                  title="Click to cycle agent status"
                  aria-label={`Cycle ${selectedNode.name} status, currently ${selectedVisual.label}`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 font-mono text-[9.5px] font-medium transition hover:brightness-110"
                  style={{
                    background: selectedVisual.bg,
                    borderColor: selectedVisual.border,
                    color: selectedVisual.text,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: selectedVisual.dot }}
                  />
                  {selectedVisual.label}
                </button>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="font-mono text-[10px] tabular-nums text-[var(--muted)]">
                  {selectedNode.latencyMs}ms
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerExpanded((v) => !v)}
                  aria-expanded={drawerExpanded}
                  aria-label={
                    drawerExpanded
                      ? "Collapse tool call details"
                      : "Expand tool call details"
                  }
                  className="inline-flex items-center gap-0.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] text-[var(--fg-2)] transition hover:border-[var(--border-hi)]"
                >
                  <span>{selectedNode.toolCalls.length} calls</span>
                  {drawerExpanded ? (
                    <ChevronDown size={10} />
                  ) : (
                    <ChevronUp size={10} />
                  )}
                </button>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {drawerExpanded ? (
                <motion.div
                  key="expanded-calls"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={spring}
                  className="overflow-hidden border-t border-[var(--border)] bg-[var(--surface)]/80"
                >
                  <ul className="max-h-[96px] divide-y divide-[var(--border)] overflow-y-auto px-3 py-1">
                    {selectedNode.toolCalls.map((call) => (
                      <li
                        key={call.id}
                        className="flex items-center justify-between gap-2 py-1 text-[10.5px]"
                      >
                        <div className="flex min-w-0 items-center gap-1.5">
                          {call.status === "error" ? (
                            <AlertTriangle
                              size={10}
                              className="shrink-0"
                              style={{
                                color:
                                  "color-mix(in srgb, #ef4444 74%, var(--fg))",
                              }}
                            />
                          ) : call.status === "running" ? (
                            <Loader2
                              size={10}
                              className={`shrink-0 ${reduced ? "" : "animate-spin"}`}
                              style={{
                                color:
                                  "color-mix(in srgb, var(--accent) 82%, var(--fg))",
                              }}
                            />
                          ) : (
                            <CheckCircle2
                              size={10}
                              className="shrink-0"
                              style={{
                                color:
                                  "color-mix(in srgb, #10b981 74%, var(--fg))",
                              }}
                            />
                          )}
                          <code className="shrink-0 font-mono text-[10px] font-semibold text-[var(--fg)]">
                            {call.tool}
                          </code>
                          <span className="truncate text-[var(--muted)]">
                            {call.summary}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] tabular-nums text-[var(--muted)]">
                          {call.latencyMs}ms
                        </span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              ) : (
                <div className="flex items-center justify-between gap-2 border-t border-[var(--border)]/60 bg-[var(--surface)]/50 px-3 py-1 text-[10px]">
                  <span className="truncate font-mono text-[var(--fg-2)]">
                    {selectedNode.toolCalls[0]?.tool}:{" "}
                    <span className="font-sans text-[var(--muted)]">
                      {selectedNode.toolCalls[0]?.summary}
                    </span>
                  </span>
                  <span className="shrink-0 text-[9.5px] text-[var(--muted)]">
                    Drag nodes
                  </span>
                </div>
              )}
            </AnimatePresence>
          </div>
        </>
      )}
    </section>
  );
}

export default ProMultiAgentOrchestrator;
