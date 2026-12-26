"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  GitFork,
  RotateCcw,
  TrendingDown,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type SankeyTone = "neutral" | "accent" | "success" | "info" | "danger";

export interface SankeyNodeInput {
  id: string;
  label: string;
  stage: number;
  tone: SankeyTone;
  isDropoff?: boolean;
}

export interface SankeyLinkInput {
  id: string;
  source: string;
  target: string;
  /** Conserved account/lead volume driving ribbon thickness. */
  volume: number;
  /** Associated monthly/annual dollar value (or lost potential for churned flows). */
  revenueUsd: number;
}

export interface ProRevenueFlowSankeyProps {
  title?: string;
  nodes?: SankeyNodeInput[];
  links?: SankeyLinkInput[];
  dropoffMode?: boolean;
  defaultDropoffMode?: boolean;
  onDropoffModeChange?: (enabled: boolean) => void;
  selectedId?: string | null;
  defaultSelectedId?: string | null;
  onSelectedIdChange?: (id: string | null) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const DEFAULT_NODES: SankeyNodeInput[] = [
  { id: "traffic", label: "Traffic", stage: 0, tone: "neutral" },
  { id: "trial", label: "Trial", stage: 1, tone: "info" },
  { id: "self-serve", label: "Self-Serve", stage: 1, tone: "accent" },
  { id: "pro", label: "Pro", stage: 2, tone: "accent" },
  { id: "team", label: "Team", stage: 2, tone: "success" },
  {
    id: "churned",
    label: "Churned",
    stage: 2,
    tone: "danger",
    isDropoff: true,
  },
];

/** Strictly flow-conserving 10,000-lead funnel across all 3 stages. */
const DEFAULT_LINKS: SankeyLinkInput[] = [
  {
    id: "traffic-trial",
    source: "traffic",
    target: "trial",
    volume: 5800,
    revenueUsd: 661200,
  },
  {
    id: "traffic-self-serve",
    source: "traffic",
    target: "self-serve",
    volume: 4200,
    revenueUsd: 445200,
  },
  {
    id: "trial-pro",
    source: "trial",
    target: "pro",
    volume: 1740,
    revenueUsd: 174000,
  },
  {
    id: "trial-team",
    source: "trial",
    target: "team",
    volume: 1624,
    revenueUsd: 487200,
  },
  {
    id: "trial-churned",
    source: "trial",
    target: "churned",
    volume: 2436,
    revenueUsd: 243600,
  },
  {
    id: "self-serve-pro",
    source: "self-serve",
    target: "pro",
    volume: 2184,
    revenueUsd: 218400,
  },
  {
    id: "self-serve-team",
    source: "self-serve",
    target: "team",
    volume: 756,
    revenueUsd: 226800,
  },
  {
    id: "self-serve-churned",
    source: "self-serve",
    target: "churned",
    volume: 1260,
    revenueUsd: 126000,
  },
];

const STAGE_TITLES = ["Acquisition", "Activation", "Monetization"];

function toneToColor(tone: SankeyTone): string {
  switch (tone) {
    case "accent":
      return "var(--accent)";
    case "success":
      return "#10b981";
    case "info":
      return "#0ea5e9";
    case "danger":
      return "#e11d48";
    case "neutral":
    default:
      return "var(--fg-2)";
  }
}

function formatMoney(usd: number): string {
  if (usd >= 1_000_000) return `$${(usd / 1_000_000).toFixed(2)}M`;
  if (usd >= 1_000) return `$${(usd / 1_000).toFixed(1)}k`;
  return `$${Math.round(usd)}`;
}

interface PositionedNode extends SankeyNodeInput {
  x: number;
  y: number;
  width: number;
  height: number;
  totalVolume: number;
  totalRevenueUsd: number;
}

interface PositionedLink extends SankeyLinkInput {
  sourceNode: PositionedNode;
  targetNode: PositionedNode;
  sy0: number;
  sy1: number;
  ty0: number;
  ty1: number;
  path: string;
  midX: number;
  midY: number;
  isDropoffLink: boolean;
  sourceSharePct: number;
  rootSharePct: number;
}

function computeSankeyLayout(
  nodes: SankeyNodeInput[],
  links: SankeyLinkInput[],
  width: number,
  height: number,
) {
  const stagesMap = new Map<number, SankeyNodeInput[]>();
  for (const n of nodes) {
    const arr = stagesMap.get(n.stage) ?? [];
    arr.push(n);
    stagesMap.set(n.stage, arr);
  }
  const stageKeys = Array.from(stagesMap.keys()).sort((a, b) => a - b);
  const stageCount = Math.max(1, stageKeys.length);

  // Compute total volume & dollar flow per node
  const inVol = new Map<string, number>();
  const outVol = new Map<string, number>();
  const inRev = new Map<string, number>();
  const outRev = new Map<string, number>();

  for (const l of links) {
    outVol.set(l.source, (outVol.get(l.source) ?? 0) + l.volume);
    inVol.set(l.target, (inVol.get(l.target) ?? 0) + l.volume);
    outRev.set(l.source, (outRev.get(l.source) ?? 0) + l.revenueUsd);
    inRev.set(l.target, (inRev.get(l.target) ?? 0) + l.revenueUsd);
  }

  const nodeVolume = (id: string) =>
    Math.max(inVol.get(id) ?? 0, outVol.get(id) ?? 0, 1);

  const compact = width < 430;
  const nodeW = compact ? 10 : 12;
  const padX = compact ? 14 : 20;
  const padTop = 24;
  const padBottom = 14;
  const nodeGap = compact ? 12 : 16;
  const availH = Math.max(100, height - padTop - padBottom);
  const availW = Math.max(120, width - padX * 2 - nodeW);

  // Determine uniform vertical scale so ribbon heights match across all stages
  let minScale = Infinity;
  for (const sk of stageKeys) {
    const stageNodes = stagesMap.get(sk) ?? [];
    const sumVol = stageNodes.reduce((s, n) => s + nodeVolume(n.id), 0);
    const usableH = Math.max(40, availH - nodeGap * Math.max(0, stageNodes.length - 1));
    if (sumVol > 0) {
      minScale = Math.min(minScale, usableH / sumVol);
    }
  }
  const pxPerUnit = Number.isFinite(minScale) ? minScale : 0.01;

  const positionedNodes = new Map<string, PositionedNode>();
  stageKeys.forEach((sk, sIdx) => {
    const stageNodes = stagesMap.get(sk) ?? [];
    const x =
      stageCount === 1
        ? padX + availW / 2
        : padX + (sIdx / (stageCount - 1)) * availW;

    const totalStageH =
      stageNodes.reduce(
        (sum, n) => sum + Math.max(12, nodeVolume(n.id) * pxPerUnit),
        0,
      ) +
      nodeGap * Math.max(0, stageNodes.length - 1);

    let cursorY = padTop + Math.max(0, (availH - totalStageH) / 2);

    for (const n of stageNodes) {
      const vol = nodeVolume(n.id);
      const h = Math.max(12, vol * pxPerUnit);
      const rev =
        n.stage === stageKeys[stageKeys.length - 1]
          ? (inRev.get(n.id) ?? 0)
          : (outRev.get(n.id) ?? inRev.get(n.id) ?? 0);

      positionedNodes.set(n.id, {
        ...n,
        x,
        y: cursorY,
        width: nodeW,
        height: h,
        totalVolume: vol,
        totalRevenueUsd: rev,
      });
      cursorY += h + nodeGap;
    }
  });

  // Compute root total volume (Stage 0 sum)
  const rootStageNodes = stagesMap.get(stageKeys[0]) ?? [];
  const rootVolume = Math.max(
    1,
    rootStageNodes.reduce((s, n) => s + nodeVolume(n.id), 0),
  );

  // Sort outgoing & incoming links cleanly by opposite node Y so ribbons don't tangle
  const outOffsets = new Map<string, number>();
  const inOffsets = new Map<string, number>();

  const validLinks = links.filter(
    (l) => positionedNodes.has(l.source) && positionedNodes.has(l.target),
  );

  const sortedLinks = [...validLinks].sort((a, b) => {
    const sa = positionedNodes.get(a.source)!;
    const sb = positionedNodes.get(b.source)!;
    if (sa.y !== sb.y) return sa.y - sb.y;
    const ta = positionedNodes.get(a.target)!;
    const tb = positionedNodes.get(b.target)!;
    return ta.y - tb.y;
  });

  const positionedLinks: PositionedLink[] = sortedLinks.map((l) => {
    const src = positionedNodes.get(l.source)!;
    const tgt = positionedNodes.get(l.target)!;

    const srcTotalOut = Math.max(1, outVol.get(l.source) ?? src.totalVolume);
    const tgtTotalIn = Math.max(1, inVol.get(l.target) ?? tgt.totalVolume);

    const srcBandH = (l.volume / srcTotalOut) * src.height;
    const tgtBandH = (l.volume / tgtTotalIn) * tgt.height;

    const sy0 = src.y + (outOffsets.get(l.source) ?? 0);
    const sy1 = sy0 + srcBandH;
    outOffsets.set(l.source, (outOffsets.get(l.source) ?? 0) + srcBandH);

    const ty0 = tgt.y + (inOffsets.get(l.target) ?? 0);
    const ty1 = ty0 + tgtBandH;
    inOffsets.set(l.target, (inOffsets.get(l.target) ?? 0) + tgtBandH);

    const sx = src.x + src.width;
    const tx = tgt.x;
    const mx = (sx + tx) / 2;

    const path = [
      `M ${sx.toFixed(1)} ${sy0.toFixed(1)}`,
      `C ${mx.toFixed(1)} ${sy0.toFixed(1)}, ${mx.toFixed(1)} ${ty0.toFixed(1)}, ${tx.toFixed(1)} ${ty0.toFixed(1)}`,
      `L ${tx.toFixed(1)} ${ty1.toFixed(1)}`,
      `C ${mx.toFixed(1)} ${ty1.toFixed(1)}, ${mx.toFixed(1)} ${sy1.toFixed(1)}, ${sx.toFixed(1)} ${sy1.toFixed(1)}`,
      "Z",
    ].join(" ");

    return {
      ...l,
      sourceNode: src,
      targetNode: tgt,
      sy0,
      sy1,
      ty0,
      ty1,
      path,
      midX: mx,
      midY: (sy0 + sy1 + ty0 + ty1) / 4,
      isDropoffLink: Boolean(tgt.isDropoff || src.isDropoff),
      sourceSharePct: (l.volume / srcTotalOut) * 100,
      rootSharePct: (l.volume / rootVolume) * 100,
    };
  });

  return {
    nodes: Array.from(positionedNodes.values()),
    nodesById: positionedNodes,
    links: positionedLinks,
    stageKeys,
    rootVolume,
    compact,
  };
}

/** Collect all upstream & downstream connected node/link IDs from a node or link anchor. */
function collectConnectedSubgraph(
  anchorId: string,
  nodesById: Map<string, PositionedNode>,
  links: PositionedLink[],
): { activeNodes: Set<string>; activeLinks: Set<string> } {
  const activeNodes = new Set<string>();
  const activeLinks = new Set<string>();

  const walkUpstream = (nodeId: string) => {
    for (const l of links) {
      if (l.target === nodeId && !activeLinks.has(l.id)) {
        activeLinks.add(l.id);
        activeNodes.add(l.source);
        walkUpstream(l.source);
      }
    }
  };

  const walkDownstream = (nodeId: string) => {
    for (const l of links) {
      if (l.source === nodeId && !activeLinks.has(l.id)) {
        activeLinks.add(l.id);
        activeNodes.add(l.target);
        walkDownstream(l.target);
      }
    }
  };

  if (nodesById.has(anchorId)) {
    activeNodes.add(anchorId);
    walkUpstream(anchorId);
    walkDownstream(anchorId);
    return { activeNodes, activeLinks };
  }

  const link = links.find((l) => l.id === anchorId);
  if (link) {
    activeLinks.add(link.id);
    activeNodes.add(link.source);
    activeNodes.add(link.target);
    walkUpstream(link.source);
    walkDownstream(link.target);
  }

  return { activeNodes, activeLinks };
}

export function ProRevenueFlowSankey({
  title = "Revenue Funnel Flow",
  nodes = DEFAULT_NODES,
  links = DEFAULT_LINKS,
  dropoffMode,
  defaultDropoffMode = false,
  onDropoffModeChange,
  selectedId,
  defaultSelectedId = null,
  onSelectedIdChange,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProRevenueFlowSankeyProps) {
  const uid = useId();
  const { snappy, reduced } = useProMotion();

  const [isDropoff, setIsDropoff] = useControllable<boolean>(
    dropoffMode,
    defaultDropoffMode,
    onDropoffModeChange,
  );
  const [lockedId, setLockedId] = useControllable<string | null>(
    selectedId,
    defaultSelectedId,
    onSelectedIdChange,
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 520,
    height: 204,
  });

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 80 && rect.height > 80) {
        setStageSize({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const layout = useMemo(
    () => computeSankeyLayout(nodes, links, stageSize.width, stageSize.height),
    [nodes, links, stageSize.width, stageSize.height],
  );

  const activeAnchorId = hoveredId ?? lockedId;

  const highlight = useMemo(() => {
    if (!activeAnchorId) return null;
    return collectConnectedSubgraph(
      activeAnchorId,
      layout.nodesById,
      layout.links,
    );
  }, [activeAnchorId, layout.nodesById, layout.links]);

  // Global funnel metrics & drop-off leakage metrics
  const metrics = useMemo(() => {
    let paidVolume = 0;
    let paidRevenue = 0;
    let churnedVolume = 0;
    let churnedRevenue = 0;
    let biggestLeak: PositionedLink | null = null;

    for (const l of layout.links) {
      if (l.isDropoffLink) {
        churnedVolume += l.volume;
        churnedRevenue += l.revenueUsd;
        if (!biggestLeak || l.volume > biggestLeak.volume) {
          biggestLeak = l;
        }
      } else if (l.targetNode.stage === layout.stageKeys[layout.stageKeys.length - 1]) {
        paidVolume += l.volume;
        paidRevenue += l.revenueUsd;
      }
    }

    return {
      paidVolume,
      paidRevenue,
      paidRatePct: (paidVolume / layout.rootVolume) * 100,
      churnedVolume,
      churnedRevenue,
      churnRatePct: (churnedVolume / layout.rootVolume) * 100,
      biggestLeak,
    };
  }, [layout.links, layout.rootVolume, layout.stageKeys]);

  const toggleSelect = useCallback(
    (id: string) => {
      if (disabled) return;
      setLockedId((prev) => (prev === id ? null : id));
    },
    [disabled, setLockedId],
  );

  const handleEntityKeyDown = useCallback(
    (e: KeyboardEvent<SVGElement>, id: string) => {
      if (disabled) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleSelect(id);
      } else if (e.key === "Escape") {
        e.preventDefault();
        setLockedId(null);
        setHoveredId(null);
      }
    },
    [disabled, toggleSelect, setLockedId],
  );

  if (state !== "ready" || nodes.length === 0 || links.length === 0) {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state === "ready" ? "empty" : state}
          title={
            state === "loading"
              ? "Computing funnel flow attribution…"
              : state === "error"
                ? "Attribution pipeline unavailable"
                : "No funnel flows configured"
          }
          detail={
            state === "error"
              ? "Revenue event graph returned incomplete stage mappings."
              : state === "empty"
                ? "Provide nodes and flow links to inspect multi-stage conversion."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const inspectedNode = activeAnchorId
    ? layout.nodesById.get(activeAnchorId) ?? null
    : null;
  const inspectedLink =
    activeAnchorId && !inspectedNode
      ? layout.links.find((l) => l.id === activeAnchorId) ?? null
      : null;

  return (
    <ProShell
      className={`@container flex h-full max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Header + Drop-off Analysis Toggle */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
            <GitFork size={13} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </h3>
            <p className="truncate font-mono text-[10px] text-[var(--muted)]">
              {layout.rootVolume.toLocaleString("en-US")} leads ·{" "}
              {metrics.paidRatePct.toFixed(1)}% paid ·{" "}
              {formatMoney(metrics.paidRevenue)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {lockedId && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => setLockedId(null)}
              aria-label="Clear locked flow selection"
              className="inline-flex h-6 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 text-[10px] font-medium text-[var(--muted)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
            >
              <RotateCcw size={10} aria-hidden="true" />
              <span className="hidden @[420px]:inline">Clear</span>
            </button>
          )}

          <motion.button
            type="button"
            role="switch"
            aria-checked={isDropoff}
            whileTap={reduced ? undefined : { scale: 0.96 }}
            transition={snappy}
            disabled={disabled}
            onClick={() => setIsDropoff((prev) => !prev)}
            className={`inline-flex h-6 items-center gap-1 rounded-full border px-2.5 text-[10px] font-semibold transition-colors disabled:cursor-not-allowed ${
              isDropoff
                ? "border-rose-500/50 bg-rose-500/15 text-rose-500"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
            }`}
          >
            <TrendingDown size={10.5} aria-hidden="true" />
            <span>Drop-off Analysis</span>
          </motion.button>
        </div>
      </div>

      {/* Interactive SVG Sankey Stage */}
      <div
        ref={stageRef}
        onMouseLeave={() => setHoveredId(null)}
        className="relative min-h-[178px] flex-1 overflow-hidden bg-[var(--surface)] select-none"
      >
        <svg
          width={stageSize.width}
          height={stageSize.height}
          role="img"
          aria-label={`${title}: Traffic splits into Trial and Self-Serve, converting into Pro, Team, and Churned`}
          className="block h-full w-full"
        >
          <defs>
            {layout.links.map((link) => (
              <linearGradient
                key={link.id}
                id={`${uid}-grad-${link.id}`}
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop
                  offset="0%"
                  stopColor={
                    isDropoff && link.isDropoffLink
                      ? "#e11d48"
                      : toneToColor(link.sourceNode.tone)
                  }
                />
                <stop
                  offset="100%"
                  stopColor={
                    isDropoff && link.isDropoffLink
                      ? "#e11d48"
                      : toneToColor(link.targetNode.tone)
                  }
                />
              </linearGradient>
            ))}
          </defs>

          {/* Stage Column Headers */}
          {layout.stageKeys.map((sk, idx) => {
            const firstInStage = layout.nodes.find((n) => n.stage === sk);
            if (!firstInStage) return null;
            const anchor =
              idx === 0
                ? "start"
                : idx === layout.stageKeys.length - 1
                  ? "end"
                  : "middle";
            const tx =
              idx === 0
                ? firstInStage.x
                : idx === layout.stageKeys.length - 1
                  ? firstInStage.x + firstInStage.width
                  : firstInStage.x + firstInStage.width / 2;

            return (
              <text
                key={sk}
                x={tx}
                y={14}
                textAnchor={anchor}
                fill="var(--muted-2)"
                fontSize={9}
                fontWeight={600}
                letterSpacing="0.06em"
                style={{ textTransform: "uppercase" }}
              >
                {STAGE_TITLES[idx] ?? `Stage ${idx + 1}`}
              </text>
            );
          })}

          {/* Curved Cubic Ribbons */}
          <g>
            {layout.links.map((link) => {
              const isHighlighted = highlight
                ? highlight.activeLinks.has(link.id)
                : isDropoff
                  ? link.isDropoffLink
                  : true;
              const isDirectAnchor = activeAnchorId === link.id;
              const fillOpacity = isDirectAnchor
                ? 0.72
                : highlight
                  ? isHighlighted
                    ? 0.56
                    : 0.08
                  : isDropoff
                    ? link.isDropoffLink
                      ? 0.64
                      : 0.11
                    : link.isDropoffLink
                      ? 0.28
                      : 0.36;

              return (
                <g key={link.id}>
                  <path
                    d={link.path}
                    fill={`url(#${uid}-grad-${link.id})`}
                    fillOpacity={fillOpacity}
                    stroke={
                      isDirectAnchor || (highlight && isHighlighted)
                        ? isDropoff && link.isDropoffLink
                          ? "#e11d48"
                          : toneToColor(link.targetNode.tone)
                        : "transparent"
                    }
                    strokeOpacity={isDirectAnchor ? 0.9 : 0.45}
                    strokeWidth={isDirectAnchor ? 1.4 : 0.8}
                    tabIndex={disabled ? -1 : 0}
                    role="button"
                    aria-pressed={lockedId === link.id}
                    aria-label={`${link.sourceNode.label} to ${link.targetNode.label}: ${link.volume.toLocaleString("en-US")} accounts, ${link.sourceSharePct.toFixed(1)}% conversion, ${formatMoney(link.revenueUsd)}`}
                    onMouseEnter={() => !disabled && setHoveredId(link.id)}
                    onFocus={() => !disabled && setHoveredId(link.id)}
                    onBlur={() => setHoveredId(null)}
                    onClick={() => toggleSelect(link.id)}
                    onKeyDown={(e) => handleEntityKeyDown(e, link.id)}
                    style={{
                      cursor: disabled ? "default" : "pointer",
                      transition: reduced
                        ? "none"
                        : "fill-opacity 180ms ease, stroke-opacity 180ms ease",
                    }}
                  />

                  {/* Drop-off Inline Callout Badges in Drop-off Analysis Mode */}
                  {isDropoff && link.isDropoffLink && (
                    <g className="pointer-events-none">
                      <rect
                        x={link.midX - 27}
                        y={link.midY - 9}
                        width={54}
                        height={18}
                        rx={9}
                        fill="var(--surface)"
                        stroke="#e11d48"
                        strokeOpacity={0.65}
                        strokeWidth={1}
                      />
                      <text
                        x={link.midX}
                        y={link.midY + 3.2}
                        textAnchor="middle"
                        fill="#e11d48"
                        fontSize={9.5}
                        fontWeight={700}
                        fontFamily="var(--font-mono)"
                      >
                        −{link.sourceSharePct.toFixed(0)}%
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {/* Sankey Nodes + Crisp Labels */}
          <g>
            {layout.nodes.map((node) => {
              const isHighlighted = highlight
                ? highlight.activeNodes.has(node.id)
                : isDropoff
                  ? Boolean(node.isDropoff) || node.stage < 2
                  : true;
              const isDirect = activeAnchorId === node.id;
              const nodeColor = toneToColor(node.tone);
              const isLastStage =
                node.stage === layout.stageKeys[layout.stageKeys.length - 1];
              const isFirstStage = node.stage === layout.stageKeys[0];

              // Place label inside the gap cleanly so it never clips outside SVG bounds
              const labelX = isLastStage
                ? node.x - 7
                : node.x + node.width + 7;
              const textAnchor = isLastStage ? "end" : "start";
              const centerY = node.y + node.height / 2;
              const showSubLabel = node.height >= 28;
              const pctOfRoot = (node.totalVolume / layout.rootVolume) * 100;

              return (
                <g
                  key={node.id}
                  tabIndex={disabled ? -1 : 0}
                  role="button"
                  aria-pressed={lockedId === node.id}
                  aria-label={`Stage node ${node.label}: ${node.totalVolume.toLocaleString("en-US")} accounts (${pctOfRoot.toFixed(1)}% of traffic), ${formatMoney(node.totalRevenueUsd)}`}
                  onMouseEnter={() => !disabled && setHoveredId(node.id)}
                  onFocus={() => !disabled && setHoveredId(node.id)}
                  onBlur={() => setHoveredId(null)}
                  onClick={() => toggleSelect(node.id)}
                  onKeyDown={(e) => handleEntityKeyDown(e, node.id)}
                  style={{
                    cursor: disabled ? "default" : "pointer",
                    opacity: isHighlighted ? 1 : 0.28,
                    transition: reduced ? "none" : "opacity 180ms ease",
                  }}
                >
                  <rect
                    x={node.x}
                    y={node.y}
                    width={node.width}
                    height={node.height}
                    rx={4}
                    fill={nodeColor}
                    stroke={isDirect ? "var(--fg)" : "var(--surface)"}
                    strokeWidth={isDirect ? 1.8 : 1}
                  />

                  {/* Subtle Label Backdrop Pill for Guaranteed WCAG Contrast Over Ribbons */}
                  <text
                    x={labelX}
                    y={showSubLabel ? centerY - 2 : centerY + 3.5}
                    textAnchor={textAnchor}
                    fill="var(--fg)"
                    fontSize={layout.compact ? 10.5 : 11.5}
                    fontWeight={600}
                    paintOrder="stroke"
                    stroke="var(--surface)"
                    strokeWidth={3.5}
                    strokeLinejoin="round"
                  >
                    {node.label}
                  </text>

                  {showSubLabel && (
                    <text
                      x={labelX}
                      y={centerY + 10.5}
                      textAnchor={textAnchor}
                      fill="var(--muted)"
                      fontSize={9.5}
                      fontFamily="var(--font-mono)"
                      paintOrder="stroke"
                      stroke="var(--surface)"
                      strokeWidth={3}
                      strokeLinejoin="round"
                    >
                      {isFirstStage
                        ? `${(node.totalVolume / 1000).toFixed(1)}k`
                        : `${pctOfRoot.toFixed(0)}% · ${formatMoney(node.totalRevenueUsd)}`}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Bottom Inspection / Drop-off Telemetry Footer */}
      <div
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] px-3 py-2 text-[10.5px]"
        style={{
          backgroundColor: isDropoff
            ? "color-mix(in srgb, #e11d48 8%, var(--surface-2))"
            : "color-mix(in srgb, var(--surface-2) 75%, transparent)",
        }}
      >
        {inspectedLink ? (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span className="inline-flex items-center gap-1 font-semibold text-[var(--fg)]">
              <span>{inspectedLink.sourceNode.label}</span>
              <ArrowRight size={10} className="text-[var(--muted)]" aria-hidden="true" />
              <span>{inspectedLink.targetNode.label}</span>
            </span>
            <span className="font-mono font-semibold tabular-nums text-[var(--accent)]">
              {inspectedLink.sourceSharePct.toFixed(1)}% conv
            </span>
            <span className="font-mono tabular-nums text-[var(--fg-2)]">
              {formatMoney(inspectedLink.revenueUsd)}
              {inspectedLink.isDropoffLink ? " leaked" : ""}
            </span>
            <span className="font-mono text-[10px] tabular-nums text-[var(--muted)]">
              ({inspectedLink.volume.toLocaleString("en-US")} accts ·{" "}
              {inspectedLink.rootSharePct.toFixed(1)}% of total)
            </span>
          </div>
        ) : inspectedNode ? (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span className="font-semibold text-[var(--fg)]">
              {inspectedNode.label}
            </span>
            <span className="font-mono font-semibold tabular-nums text-[var(--accent)]">
              {((inspectedNode.totalVolume / layout.rootVolume) * 100).toFixed(1)}%
              of traffic
            </span>
            <span className="font-mono tabular-nums text-[var(--fg-2)]">
              {formatMoney(inspectedNode.totalRevenueUsd)}
              {inspectedNode.isDropoff ? " lost" : " flow"}
            </span>
            <span className="font-mono text-[10px] tabular-nums text-[var(--muted)]">
              ({inspectedNode.totalVolume.toLocaleString("en-US")} accounts)
            </span>
          </div>
        ) : isDropoff ? (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span className="inline-flex items-center gap-1 font-semibold text-rose-500">
              <AlertTriangle size={11} aria-hidden="true" />
              <span>
                Leakage: {metrics.churnRatePct.toFixed(1)}% (
                {metrics.churnedVolume.toLocaleString("en-US")})
              </span>
            </span>
            {metrics.biggestLeak && (
              <span className="font-mono text-[10px] text-[var(--fg-2)]">
                Top leak: {metrics.biggestLeak.sourceNode.label} →{" "}
                {metrics.biggestLeak.targetNode.label} (
                {formatMoney(metrics.biggestLeak.revenueUsd)})
              </span>
            )}
            <span className="hidden font-mono text-[10px] text-[var(--muted)] @[540px]:inline">
              +10% recovery = +{formatMoney(metrics.churnedRevenue * 0.1)}
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
            <span className="text-[var(--muted)]">
              Hover or click any node or ribbon to trace upstream &amp; downstream flow
            </span>
            <span className="font-mono text-[10px] font-semibold tabular-nums text-[var(--fg-2)]">
              Net Paid: {formatMoney(metrics.paidRevenue)}
            </span>
          </div>
        )}
      </div>
    </ProShell>
  );
}

export default ProRevenueFlowSankey;
