import { lazy } from "react";
import type { Entry } from "./catalog";

/**
 * Registry of Nudge Pro premium-only components.
 * Raw TSX sources live in components/premium/ and are served exclusively via
 * /api/premium/source/[slug] after server-side HMAC entitlement verification.
 */
export const premiumLibrary: Entry[] = [
  // =========================================================================
  // BATCH 1 — AI & Agent UI (10)
  // =========================================================================
  {
    slug: "pro-branching-chat-thread",
    name: "Branching Chat Thread",
    group: "Unique · AI & Agent UI",
    category: "Tactile",
    gesture: "Press",
    tone: "night",
    tier: "premium",
    description:
      "Tree-structured streaming chat thread with token-by-token playback, inline prompt forking, sibling branch navigation, and copyable code blocks.",
    usage: `import ProBranchingChatThread from "@/components/premium/pro-branching-chat-thread";

export default function Example() {
  return <ProBranchingChatThread state="ready" />;
}`,
    propsTable: [
      { name: "initialTree", type: "BranchTreeState", default: "Default demo tree", description: "Optional initial conversation DAG and active branch indices." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading skeleton, empty, or error recovery state." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables streaming, editing, and branch actions." },
      { name: "onRetry", type: "() => void", default: "—", description: "Callback invoked from the error recovery retry button." },
    ],
    Preview: lazy(() => import("./premium/pro-branching-chat-thread")),
  },
  {
    slug: "pro-multi-agent-orchestrator",
    name: "Multi-Agent Orchestrator",
    group: "Unique · AI & Agent UI",
    category: "Experimental",
    gesture: "Drag",
    tone: "night",
    tier: "premium",
    description:
      "Interactive multi-agent DAG with draggable nodes, animated SVG light-pulse handoff packets, failure rerouting simulation, and tool-call inspector.",
    usage: `import ProMultiAgentOrchestrator from "@/components/premium/pro-multi-agent-orchestrator";

export default function Example() {
  return <ProMultiAgentOrchestrator autoPlay />;
}`,
    propsTable: [
      { name: "nodes", type: "AgentNode[]", default: "4 default agents", description: "Controlled or initial agent node positions and telemetry." },
      { name: "autoPlay", type: "boolean", default: "true", description: "Starts animated message-packet propagation on mount." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls surface loading, empty, or error fallback view." },
      { name: "disabled", type: "boolean", default: "false", description: "Locks node dragging and simulation controls." },
    ],
    Preview: lazy(() => import("./premium/pro-multi-agent-orchestrator")),
  },
  {
    slug: "pro-prompt-canvas-composer",
    name: "Prompt Canvas Composer",
    group: "Unique · AI & Agent UI",
    category: "Tactile",
    gesture: "Type",
    tone: "night",
    tier: "premium",
    description:
      "Multimodal composer with keyboard-navigable / slash commands, editable {{variable}} pills, attachment upload recovery, and live token budget bar.",
    usage: `import ProPromptCanvasComposer from "@/components/premium/pro-prompt-canvas-composer";

export default function Example() {
  return <ProPromptCanvasComposer maxTokens={4096} />;
}`,
    propsTable: [
      { name: "value", type: "string", default: "Uncontrolled", description: "Controlled prompt text value." },
      { name: "onChange", type: "(next: string) => void", default: "—", description: "Change handler for controlled prompt text." },
      { name: "maxTokens", type: "number", default: "4096", description: "Token budget cap used by the live meter." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Displays loading, empty, or error fallback states." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables prompt editing, attachments, and submit." },
    ],
    Preview: lazy(() => import("./premium/pro-prompt-canvas-composer")),
  },
  {
    slug: "pro-agent-replay-scrubber",
    name: "Agent Run Replay Scrubber",
    group: "Unique · AI & Agent UI",
    category: "Remix",
    gesture: "Drag",
    tone: "night",
    tier: "premium",
    description:
      "Waterfall trace flamegraph with a millisecond time-travel playhead scrubber, status filters, live replay loop, and expandable I/O span inspector.",
    usage: `import ProAgentReplayScrubber from "@/components/premium/pro-agent-replay-scrubber";

export default function Example() {
  return <ProAgentReplayScrubber totalDurationMs={2400} />;
}`,
    propsTable: [
      { name: "spans", type: "TraceSpan[]", default: "7 nested spans", description: "Hierarchical trace spans with start/end timings and payloads." },
      { name: "totalDurationMs", type: "number", default: "2400", description: "Total trace duration represented across the scrubber ruler." },
      { name: "playheadMs", type: "number", default: "Uncontrolled", description: "Controlled scrubber timestamp in milliseconds." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
    ],
    Preview: lazy(() => import("./premium/pro-agent-replay-scrubber")),
  },
  {
    slug: "pro-tool-sandbox-inspector",
    name: "Tool-Call Sandbox Inspector",
    group: "Unique · AI & Agent UI",
    category: "Minimal",
    gesture: "Type",
    tone: "night",
    tier: "premium",
    description:
      "Editable JSON tool-argument playground with live syntax validation, dry-run replay latency gauge, side-by-side output diff, and timeout recovery.",
    usage: `import ProToolSandboxInspector from "@/components/premium/pro-tool-sandbox-inspector";

export default function Example() {
  return <ProToolSandboxInspector toolName="query_metrics" />;
}`,
    propsTable: [
      { name: "toolName", type: "string", default: '"query_metrics"', description: "Displayed identifier of the inspected agent tool." },
      { name: "initialArgs", type: "string", default: "Formatted JSON", description: "Initial JSON argument payload loaded into the editor." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error fallback state." },
      { name: "disabled", type: "boolean", default: "false", description: "Prevents editing arguments or triggering replay." },
    ],
    Preview: lazy(() => import("./premium/pro-tool-sandbox-inspector")),
  },
  {
    slug: "pro-semantic-citation-lens",
    name: "Semantic Citation Lens",
    group: "Unique · AI & Agent UI",
    category: "Minimal",
    gesture: "Hover",
    tone: "night",
    tier: "premium",
    description:
      "Inline citation hover lens that illuminates matched source spans, displays entailment confidence or conflicts, and pins sources to an evidence rail.",
    usage: `import ProSemanticCitationLens from "@/components/premium/pro-semantic-citation-lens";

export default function Example() {
  return <ProSemanticCitationLens defaultVerifyAll={false} />;
}`,
    propsTable: [
      { name: "sources", type: "CitationSource[]", default: "4 sample sources", description: "Grounding documents with excerpt spans and confidence scores." },
      { name: "defaultVerifyAll", type: "boolean", default: "false", description: "Initial state of the claim verification overlay." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Surface state for loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables citation pinning and audit toggles." },
    ],
    Preview: lazy(() => import("./premium/pro-semantic-citation-lens")),
  },
  {
    slug: "pro-reasoning-tree-explorer",
    name: "Reasoning Tree Explorer",
    group: "Unique · AI & Agent UI",
    category: "Minimal",
    gesture: "Press",
    tone: "night",
    tier: "premium",
    description:
      "Keyboard-navigable WAI-ARIA thought tree showing chosen reasoning paths alongside pruned dead-end branches, confidence bars, and token budgets.",
    usage: `import ProReasoningTreeExplorer from "@/components/premium/pro-reasoning-tree-explorer";

export default function Example() {
  return <ProReasoningTreeExplorer defaultShowPruned />;
}`,
    propsTable: [
      { name: "nodes", type: "ThoughtNode[]", default: "Demo reasoning tree", description: "Recursive reasoning tree nodes with status and token cost." },
      { name: "defaultShowPruned", type: "boolean", default: "true", description: "Whether pruned dead-end branches are visible initially." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error states." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables tree expansion and selection." },
    ],
    Preview: lazy(() => import("./premium/pro-reasoning-tree-explorer")),
  },
  {
    slug: "pro-cost-budget-forecast",
    name: "Token & Cost Budget Forecaster",
    group: "Unique · AI & Agent UI",
    category: "Remix",
    gesture: "Drag",
    tone: "night",
    tier: "premium",
    description:
      "Multi-tier LLM spend simulator separating input, cached, and output tokens with interactive traffic sliders and a live hard budget circuit-breaker.",
    usage: `import ProCostBudgetForecast from "@/components/premium/pro-cost-budget-forecast";

export default function Example() {
  return <ProCostBudgetForecast defaultTier="balanced" />;
}`,
    propsTable: [
      { name: "defaultTier", type: '"frontier" | "balanced" | "fast"', default: '"balanced"', description: "Initial model pricing tier selected." },
      { name: "tiers", type: "ModelTierConfig[]", default: "3 model tiers", description: "Custom per-million token pricing definitions." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Locks pricing sliders and tier switching." },
    ],
    Preview: lazy(() => import("./premium/pro-cost-budget-forecast")),
  },
  {
    slug: "pro-voice-reactive-resonator",
    name: "Voice Reactive Resonator",
    group: "Unique · AI & Agent UI",
    category: "Experimental",
    gesture: "Press",
    tone: "night",
    tier: "premium",
    description:
      "60fps HiDPI canvas harmonic plasma resonator morphing across Idle, Listening, Thinking, and Speaking modes with barge-in shockwave and 12-band meter.",
    usage: `import ProVoiceReactiveResonator from "@/components/premium/pro-voice-reactive-resonator";

export default function Example() {
  return <ProVoiceReactiveResonator defaultMode="speaking" />;
}`,
    propsTable: [
      { name: "mode", type: '"idle" | "listening" | "thinking" | "speaking"', default: "Uncontrolled", description: "Controlled conversational voice mode." },
      { name: "defaultMode", type: "VoiceResonatorMode", default: '"listening"', description: "Initial voice mode when uncontrolled." },
      { name: "onModeChange", type: "(mode: VoiceResonatorMode) => void", default: "—", description: "Fired when user switches mode or triggers barge-in." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
    ],
    Preview: lazy(() => import("./premium/pro-voice-reactive-resonator")),
  },
  {
    slug: "pro-eval-arena-matrix",
    name: "Model Eval & Diff Arena",
    group: "Unique · AI & Agent UI",
    category: "Remix",
    gesture: "Press",
    tone: "night",
    tier: "premium",
    description:
      "Side-by-side LLM evaluation studio with word-level LCS diff highlighting, blind identity reveal, latency/cost scoreboard, and rubric sliders.",
    usage: `import ProEvalArenaMatrix from "@/components/premium/pro-eval-arena-matrix";

export default function Example() {
  return <ProEvalArenaMatrix defaultBlindMode />;
}`,
    propsTable: [
      { name: "defaultBlindMode", type: "boolean", default: "true", description: "Masks model identities until a vote is cast." },
      { name: "onVote", type: '(vote: "A" | "B" | "tie") => void', default: "—", description: "Callback fired when an evaluation vote is locked." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables voting, diff toggle, and rubric sliders." },
    ],
    Preview: lazy(() => import("./premium/pro-eval-arena-matrix")),
  },

  // =========================================================================
  // BATCH 2 — Data & Dashboards (10)
  // =========================================================================
  {
    slug: "pro-spreadsheet-grid",
    name: "Virtualized Formula Data Grid",
    group: "Unique · Data & Dashboards",
    category: "Tactile",
    gesture: "Type",
    tone: "night",
    tier: "premium",
    description:
      "Windowed 2,500-row virtual data grid with inline editing, recursive-descent =SUM()/=AVG() formula engine, sorting, keyboard nav, and undo/redo.",
    usage: `import ProSpreadsheetGrid from "@/components/premium/pro-spreadsheet-grid";

export default function Example() {
  return <ProSpreadsheetGrid rowCount={2500} />;
}`,
    propsTable: [
      { name: "initialRows", type: "SpreadsheetRow[]", default: "2,500 generated rows", description: "Optional dataset backing the virtualized formula grid." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading skeleton, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Locks inline cell editing and formula bar." },
      { name: "onRetry", type: "() => void", default: "—", description: "Callback fired from error retry button." },
    ],
    Preview: lazy(() => import("./premium/pro-spreadsheet-grid")),
  },
  {
    slug: "pro-scrubbable-telemetry-chart",
    name: "Scrubbable Live Telemetry Chart",
    group: "Unique · Data & Dashboards",
    category: "Experimental",
    gesture: "Hover",
    tone: "night",
    tier: "premium",
    description:
      "Dual-series Catmull-Rom SVG telemetry chart with live tick feed, pointer/keyboard crosshair scrubbing, range switching, and anomaly incident inspection.",
    usage: `import ProScrubbableTelemetryChart from "@/components/premium/pro-scrubbable-telemetry-chart";

export default function Example() {
  return <ProScrubbableTelemetryChart defaultRange="5M" />;
}`,
    propsTable: [
      { name: "defaultRange", type: '"1M" | "5M" | "15M"', default: '"5M"', description: "Initial telemetry lookback window." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
      { name: "disabled", type: "boolean", default: "false", description: "Pauses interaction and range controls." },
      { name: "onRetry", type: "() => void", default: "—", description: "Retry handler for error state." },
    ],
    Preview: lazy(() => import("./premium/pro-scrubbable-telemetry-chart")),
  },
  {
    slug: "pro-cohort-retention-matrix",
    name: "Cohort Retention Heatmap",
    group: "Unique · Data & Dashboards",
    category: "Minimal",
    gesture: "Hover",
    tone: "night",
    tier: "premium",
    description:
      "Triangular SaaS cohort retention heatmap with synchronized row/column crosshairs, % Retained vs Users toggle, velocity readout, and CSV export.",
    usage: `import ProCohortRetentionMatrix from "@/components/premium/pro-cohort-retention-matrix";

export default function Example() {
  return <ProCohortRetentionMatrix defaultMode="percent" />;
}`,
    propsTable: [
      { name: "cohorts", type: "CohortRow[]", default: "6 weekly cohorts", description: "Cohort rows with weekly retention counts." },
      { name: "defaultMode", type: '"percent" | "users"', default: '"percent"', description: "Initial metric display mode." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Surface state for loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables mode toggle and CSV export." },
    ],
    Preview: lazy(() => import("./premium/pro-cohort-retention-matrix")),
  },
  {
    slug: "pro-kpi-metric-deck",
    name: "KPI Metric Deck with Sparklines",
    group: "Unique · Data & Dashboards",
    category: "Remix",
    gesture: "Hover",
    tone: "night",
    tier: "premium",
    description:
      "Four architectural KPI cards with per-card pointer & keyboard scrubbable SVG sparklines, 7D/30D/90D spring switcher, and target pacing bars.",
    usage: `import ProKpiMetricDeck from "@/components/premium/pro-kpi-metric-deck";

export default function Example() {
  return <ProKpiMetricDeck defaultPeriod="30D" />;
}`,
    propsTable: [
      { name: "metrics", type: "KpiMetricItem[]", default: "4 SaaS KPI cards", description: "Metric items with multi-period time-series data." },
      { name: "defaultPeriod", type: '"7D" | "30D" | "90D"', default: '"30D"', description: "Initial reporting horizon." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables period switcher and sparkline scrubbing." },
    ],
    Preview: lazy(() => import("./premium/pro-kpi-metric-deck")),
  },
  {
    slug: "pro-revenue-flow-sankey",
    name: "Interactive Flow Sankey",
    group: "Unique · Data & Dashboards",
    category: "Experimental",
    gesture: "Hover",
    tone: "night",
    tier: "premium",
    description:
      "Flow-conserving cubic Bézier SVG Sankey diagram with upstream/downstream path illumination, conversion telemetry, and drop-off leakage analysis.",
    usage: `import ProRevenueFlowSankey from "@/components/premium/pro-revenue-flow-sankey";

export default function Example() {
  return <ProRevenueFlowSankey defaultShowDropOff={false} />;
}`,
    propsTable: [
      { name: "nodes", type: "SankeyNodeInput[]", default: "6 funnel stages", description: "Stage nodes organized by column." },
      { name: "links", type: "SankeyLinkInput[]", default: "Flow links", description: "Directed flow ribbons with volume values." },
      { name: "defaultShowDropOff", type: "boolean", default: "false", description: "Highlights leakage paths and recoverable revenue." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
    ],
    Preview: lazy(() => import("./premium/pro-revenue-flow-sankey")),
  },
  {
    slug: "pro-force-cluster-graph",
    name: "Force-Directed Network Graph",
    group: "Unique · Data & Dashboards",
    category: "Experimental",
    gesture: "Drag",
    tone: "night",
    tier: "premium",
    description:
      "60fps HiDPI canvas physics network graph with Coulomb/Hooke forces, draggable nodes, zoom/pan, cluster gravity toggle, and live search highlight.",
    usage: `import ProForceClusterGraph from "@/components/premium/pro-force-cluster-graph";

export default function Example() {
  return <ProForceClusterGraph defaultClusterGravity />;
}`,
    propsTable: [
      { name: "nodes", type: "ForceGraphNode[]", default: "18 service nodes", description: "Graph nodes grouped into Edge, Core, and Data clusters." },
      { name: "links", type: "ForceGraphLink[]", default: "Service edges", description: "Spring-connected edges between nodes." },
      { name: "defaultClusterGravity", type: "boolean", default: "true", description: "Pulls nodes toward cluster centroids." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error fallback state." },
    ],
    Preview: lazy(() => import("./premium/pro-force-cluster-graph")),
  },
  {
    slug: "pro-timeline-gantt-scheduler",
    name: "Drag-Resize Gantt Scheduler",
    group: "Unique · Data & Dashboards",
    category: "Tactile",
    gesture: "Drag",
    tone: "night",
    tier: "premium",
    description:
      "Interactive 14-day Gantt timeline with snap-to-day bar dragging, edge duration resizing, dynamic SVG dependency arrows, and Critical Path Method analysis.",
    usage: `import ProTimelineGanttScheduler from "@/components/premium/pro-timeline-gantt-scheduler";

export default function Example() {
  return <ProTimelineGanttScheduler defaultShowCriticalPath />;
}`,
    propsTable: [
      { name: "tasks", type: "GanttTask[]", default: "5 dependent tasks", description: "Controlled or initial task bars with dependencies." },
      { name: "defaultShowCriticalPath", type: "boolean", default: "false", description: "Highlights zero-slack critical path tasks and edges." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
      { name: "disabled", type: "boolean", default: "false", description: "Locks dragging, resizing, and auto-cascade." },
    ],
    Preview: lazy(() => import("./premium/pro-timeline-gantt-scheduler")),
  },
  {
    slug: "pro-physics-kanban-studio",
    name: "Physics Kanban with WIP Limits",
    group: "Unique · Data & Dashboards",
    category: "Tactile",
    gesture: "Press",
    tone: "night",
    tier: "premium",
    description:
      "Spring-layout Kanban studio with shared layoutId transitions across columns, live WIP breach halo & auto-recovery, priority filters, and quick-add.",
    usage: `import ProPhysicsKanbanStudio from "@/components/premium/pro-physics-kanban-studio";

export default function Example() {
  return <ProPhysicsKanbanStudio wipLimit={2} />;
}`,
    propsTable: [
      { name: "cards", type: "KanbanCard[]", default: "Demo sprint board", description: "Controlled or initial Kanban card collection." },
      { name: "wipLimit", type: "number", default: "2", description: "Maximum active cards allowed in In Progress before breach alert." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables card moves and task creation." },
    ],
    Preview: lazy(() => import("./premium/pro-physics-kanban-studio")),
  },
  {
    slug: "pro-structured-log-tailer",
    name: "Structured Live Log Tailer",
    group: "Unique · Data & Dashboards",
    category: "Minimal",
    gesture: "Type",
    tone: "night",
    tier: "premium",
    description:
      "Virtualized live streaming log console with severity filter chips, safe regex search highlighting, auto-scroll lock, and collapsible JSON payload viewer.",
    usage: `import ProStructuredLogTailer from "@/components/premium/pro-structured-log-tailer";

export default function Example() {
  return <ProStructuredLogTailer defaultLive />;
}`,
    propsTable: [
      { name: "entries", type: "StructuredLogEntry[]", default: "Seeded telemetry logs", description: "Initial structured log lines." },
      { name: "defaultLive", type: "boolean", default: "true", description: "Starts deterministic streaming log ingestion on mount." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables live tailing and filters." },
    ],
    Preview: lazy(() => import("./premium/pro-structured-log-tailer")),
  },
  {
    slug: "pro-arc-globe-telemetry",
    name: "3D Arc Globe Telemetry",
    group: "Unique · Data & Dashboards",
    category: "Experimental",
    gesture: "Drag",
    tone: "night",
    tier: "premium",
    description:
      "60fps HiDPI canvas 3D dot-matrix globe with drag-to-rotate inertia, animated SLERP great-circle latency arcs, and clickable global region telemetry.",
    usage: `import ProArcGlobeTelemetry from "@/components/premium/pro-arc-globe-telemetry";

export default function Example() {
  return <ProArcGlobeTelemetry defaultRegion="SFO" />;
}`,
    propsTable: [
      { name: "regions", type: "GlobeRegion[]", default: "6 global edge regions", description: "Geographic edge nodes plotted on the sphere." },
      { name: "routes", type: "GlobeArcRoute[]", default: "Inter-region arcs", description: "Animated great-circle traffic links with RTT." },
      { name: "defaultRegion", type: "GlobeRegionCode", default: '"SFO"', description: "Initially focused region telemetry card." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
    ],
    Preview: lazy(() => import("./premium/pro-arc-globe-telemetry")),
  },

  // =========================================================================
  // BATCH 3 — Navigation (7) + Advanced Inputs (3)
  // =========================================================================
  {
    slug: "pro-nested-command-studio",
    name: "Nested Command Palette",
    group: "Unique · Navigation",
    category: "Tactile",
    gesture: "Type",
    tone: "night",
    tier: "premium",
    description:
      "Multi-level push/pop command studio with animated breadcrumbs, subsequence fuzzy match highlighting, Tab preview inspector, and Backspace pop.",
    usage: `import ProNestedCommandStudio from "@/components/premium/pro-nested-command-studio";

export default function Example() {
  return <ProNestedCommandStudio defaultShowPreview />;
}`,
    propsTable: [
      { name: "pages", type: "Record<CommandPageId, CommandPalettePage>", default: "5 nested pages", description: "Hierarchical command pages and action items." },
      { name: "defaultShowPreview", type: "boolean", default: "true", description: "Shows the right-hand command metadata inspector." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables command filtering and execution." },
    ],
    Preview: lazy(() => import("./premium/pro-nested-command-studio")),
  },
  {
    slug: "pro-spatial-dock-bar",
    name: "Spatial Magnification Dock",
    group: "Unique · Navigation",
    category: "Tactile",
    gesture: "Hover",
    tone: "night",
    tier: "premium",
    description:
      "Proximity-scaled spring dock with live floating window-peek preview cards, running indicators, notification badges, and roving keyboard navigation.",
    usage: `import ProSpatialDockBar from "@/components/premium/pro-spatial-dock-bar";

export default function Example() {
  return <ProSpatialDockBar defaultActiveId="canvas" />;
}`,
    propsTable: [
      { name: "apps", type: "SpatialDockApp[]", default: "6 studio apps", description: "Dock application entries with badge counts and status." },
      { name: "activeId", type: "DockAppId", default: "Uncontrolled", description: "Controlled active application identifier." },
      { name: "defaultActiveId", type: "DockAppId", default: '"canvas"', description: "Initial active app when uncontrolled." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
    ],
    Preview: lazy(() => import("./premium/pro-spatial-dock-bar")),
  },
  {
    slug: "pro-radial-pie-menu",
    name: "Radial Context Pie Menu",
    group: "Unique · Navigation",
    category: "Experimental",
    gesture: "Press",
    tone: "night",
    tier: "premium",
    description:
      "Gesture-driven 6-wedge SVG radial pie menu opened via click, hold-drag, or right-click with atan2 magnetic sector targeting and keyboard cycling.",
    usage: `import ProRadialPieMenu from "@/components/premium/pro-radial-pie-menu";

export default function Example() {
  return <ProRadialPieMenu />;
}`,
    propsTable: [
      { name: "actions", type: "RadialPieAction[]", default: "6 studio actions", description: "Circular menu sectors with labels, icons, and shortcuts." },
      { name: "onExecute", type: "(event: RadialExecutionEvent) => void", default: "—", description: "Callback fired when a radial wedge is triggered." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables opening the radial context menu." },
    ],
    Preview: lazy(() => import("./premium/pro-radial-pie-menu")),
  },
  {
    slug: "pro-morphing-mega-nav",
    name: "Morphing Viewport Mega Menu",
    group: "Unique · Navigation",
    category: "Tactile",
    gesture: "Hover",
    tone: "night",
    tier: "premium",
    description:
      "Shared spring-sized mega-menu viewport smoothly morphing width, height, pointer caret, and directional horizontal content slides across nav triggers.",
    usage: `import ProMorphingMegaNav from "@/components/premium/pro-morphing-mega-nav";

export default function Example() {
  return <ProMorphingMegaNav defaultOpenId="platform" />;
}`,
    propsTable: [
      { name: "sections", type: "MegaNavSection[]", default: "4 nav sections", description: "Mega menu sections with columns and feature links." },
      { name: "openId", type: "MegaMenuId | null", default: "Uncontrolled", description: "Controlled currently expanded menu trigger." },
      { name: "defaultOpenId", type: "MegaMenuId | null", default: '"platform"', description: "Initial expanded panel." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
    ],
    Preview: lazy(() => import("./premium/pro-morphing-mega-nav")),
  },
  {
    slug: "pro-living-status-island",
    name: "Expanding Status Island Pill",
    group: "Unique · Navigation",
    category: "Remix",
    gesture: "Press",
    tone: "night",
    tier: "premium",
    description:
      "Interruptible spring status capsule morphing across Idle, Deploying progress ring, Voice Call waveform, Incident Alert, and Quick Actions states.",
    usage: `import ProLivingStatusIsland from "@/components/premium/pro-living-status-island";

export default function Example() {
  return <ProLivingStatusIsland defaultMode="deploying" />;
}`,
    propsTable: [
      { name: "mode", type: '"idle" | "deploying" | "call" | "alert" | "actions"', default: "Uncontrolled", description: "Controlled status island mode." },
      { name: "defaultMode", type: "IslandMode", default: '"deploying"', description: "Initial mode when uncontrolled." },
      { name: "onModeChange", type: "(mode: IslandMode) => void", default: "—", description: "Fired whenever the island transitions state." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
    ],
    Preview: lazy(() => import("./premium/pro-living-status-island")),
  },
  {
    slug: "pro-spotlight-tour-engine",
    name: "Spotlight Product Tour",
    group: "Unique · Navigation",
    category: "Remix",
    gesture: "Press",
    tone: "night",
    tier: "premium",
    description:
      "SVG cutout spotlight mask smoothly gliding across live target DOM elements with positioned spring coachmarks, step progress, and keyboard nav.",
    usage: `import ProSpotlightTourEngine from "@/components/premium/pro-spotlight-tour-engine";

export default function Example() {
  return <ProSpotlightTourEngine defaultStep={0} />;
}`,
    propsTable: [
      { name: "steps", type: "SpotlightTourStep[]", default: "4 product steps", description: "Ordered tour step titles, targets, and descriptions." },
      { name: "defaultStep", type: "number", default: "0", description: "Starting step index when uncontrolled." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables tour step advancement." },
    ],
    Preview: lazy(() => import("./premium/pro-spotlight-tour-engine")),
  },
  {
    slug: "pro-virtual-tree-sidebar",
    name: "Collapsible Tree Sidebar",
    group: "Unique · Navigation",
    category: "Minimal",
    gesture: "Type",
    tone: "night",
    tier: "premium",
    description:
      "WAI-ARIA tree sidebar with fuzzy auto-expanding search, inline F2 renaming, file creation, reparent drop indicators, and full arrow-key navigation.",
    usage: `import ProVirtualTreeSidebar from "@/components/premium/pro-virtual-tree-sidebar";

export default function Example() {
  return <ProVirtualTreeSidebar />;
}`,
    propsTable: [
      { name: "initialNodes", type: "TreeNode[]", default: "Codebase tree", description: "Recursive file and folder tree structure." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables renaming, file creation, and drag reparenting." },
      { name: "onRetry", type: "() => void", default: "—", description: "Retry handler for error state." },
    ],
    Preview: lazy(() => import("./premium/pro-virtual-tree-sidebar")),
  },
  {
    slug: "pro-nlp-date-range",
    name: "Natural-Language Date Range Picker",
    group: "Unique · Advanced Inputs",
    category: "Tactile",
    gesture: "Type",
    tone: "night",
    tier: "premium",
    description:
      "SSR-safe natural-language date parser ('last 14 days', 'next mon for 5 days', 'q4') paired with an interactive range calendar and hover previews.",
    usage: `import ProNlpDateRange from "@/components/premium/pro-nlp-date-range";

export default function Example() {
  return <ProNlpDateRange anchorDate="2026-12-26" />;
}`,
    propsTable: [
      { name: "value", type: "DateRangeValue", default: "Uncontrolled", description: "Controlled ISO start/end date range." },
      { name: "anchorDate", type: "string", default: '"2026-12-26"', description: "Deterministic UTC reference anchor for relative NLP parsing." },
      { name: "onChange", type: "(range: DateRangeValue) => void", default: "—", description: "Fired when a new date range is parsed or picked." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
    ],
    Preview: lazy(() => import("./premium/pro-nlp-date-range")),
  },
  {
    slug: "pro-visual-query-builder",
    name: "Visual Boolean Query Builder",
    group: "Unique · Advanced Inputs",
    category: "Minimal",
    gesture: "Press",
    tone: "night",
    tier: "premium",
    description:
      "Nested AND/OR boolean rule composer with field-aware typed operators, live SQL & JSON AST tabs, copy button, and deterministic match estimates.",
    usage: `import ProVisualQueryBuilder from "@/components/premium/pro-visual-query-builder";

export default function Example() {
  return <ProVisualQueryBuilder defaultPreviewMode="sql" />;
}`,
    propsTable: [
      { name: "value", type: "QueryGroup", default: "Uncontrolled", description: "Controlled root boolean query AST." },
      { name: "defaultPreviewMode", type: '"sql" | "json"', default: '"sql"', description: "Initial compiled output format tab." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables rule editing and group mutation." },
    ],
    Preview: lazy(() => import("./premium/pro-visual-query-builder")),
  },
  {
    slug: "pro-dnd-form-architect",
    name: "Drag-and-Drop Form Builder",
    group: "Unique · Advanced Inputs",
    category: "Tactile",
    gesture: "Drag",
    tone: "night",
    tier: "premium",
    description:
      "Visual form schema studio with field palette, spring Reorder drag-and-drop canvas, inline property inspector, live preview mode, and JSON Schema export.",
    usage: `import ProDndFormArchitect from "@/components/premium/pro-dnd-form-architect";

export default function Example() {
  return <ProDndFormArchitect defaultMode="builder" />;
}`,
    propsTable: [
      { name: "fields", type: "FormFieldSchema[]", default: "4 starter fields", description: "Controlled or initial ordered form fields." },
      { name: "defaultMode", type: '"builder" | "preview" | "schema"', default: '"builder"', description: "Initial workspace view mode." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Locks field reordering and property editing." },
    ],
    Preview: lazy(() => import("./premium/pro-dnd-form-architect")),
  },

  // =========================================================================
  // BATCH 4 — Advanced Inputs (5) + Marketing Sections (5)
  // =========================================================================
  {
    slug: "pro-async-combobox",
    name: "Async Multi-Select Combobox",
    group: "Unique · Advanced Inputs",
    category: "Minimal",
    gesture: "Type",
    tone: "night",
    tier: "premium",
    description:
      "Debounced async multi-select combobox with grouped results, create-new tag flow, API error retry simulation, spring chips, and WAI-ARIA navigation.",
    usage: `import ProAsyncCombobox from "@/components/premium/pro-async-combobox";

export default function Example() {
  return <ProAsyncCombobox placeholder="Search capabilities…" />;
}`,
    propsTable: [
      { name: "value", type: "string[]", default: "Uncontrolled", description: "Controlled array of selected option IDs." },
      { name: "options", type: "AsyncComboboxOption[]", default: "Grouped catalog", description: "Searchable grouped combobox options." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error fallback state." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables search input and chip removal." },
    ],
    Preview: lazy(() => import("./premium/pro-async-combobox")),
  },
  {
    slug: "pro-resumable-uploader",
    name: "Resumable Chunked File Uploader",
    group: "Unique · Advanced Inputs",
    category: "Tactile",
    gesture: "Drag",
    tone: "night",
    tier: "premium",
    description:
      "Drag-and-drop chunked uploader with 8-segment per-file progress rails, live MB/s ETA telemetry, pause/resume, and network-drop exponential backoff retry.",
    usage: `import ProResumableUploader from "@/components/premium/pro-resumable-uploader";

export default function Example() {
  return <ProResumableUploader />;
}`,
    propsTable: [
      { name: "initialTransfers", type: "UploadTransfer[]", default: "Seeded transfer queue", description: "Initial file transfer entries with chunk states." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables dropzone, pause/resume, and fault controls." },
      { name: "onRetry", type: "() => void", default: "—", description: "Retry callback when surface is in error state." },
    ],
    Preview: lazy(() => import("./premium/pro-resumable-uploader")),
  },
  {
    slug: "pro-image-crop-annotator",
    name: "Image Crop & Vector Annotator",
    group: "Unique · Advanced Inputs",
    category: "Experimental",
    gesture: "Drag",
    tone: "night",
    tier: "premium",
    description:
      "HiDPI canvas crop and vector annotation studio with aspect-ratio frames, zoom/rotate, arrow/box/highlight drawing, undo stack, and PNG export.",
    usage: `import ProImageCropAnnotator from "@/components/premium/pro-image-crop-annotator";

export default function Example() {
  return <ProImageCropAnnotator defaultAspect="16:9" />;
}`,
    propsTable: [
      { name: "defaultAspect", type: '"free" | "16:9" | "4:3" | "1:1"', default: '"16:9"', description: "Initial crop aspect ratio constraint." },
      { name: "onExport", type: "(artifact: ExportedCropArtifact) => void", default: "—", description: "Receives exported PNG data URL and crop metadata." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Locks crop frame, zoom, and drawing tools." },
    ],
    Preview: lazy(() => import("./premium/pro-image-crop-annotator")),
  },
  {
    slug: "pro-mention-doc-editor",
    name: "Rich Text Editor with @Mentions",
    group: "Unique · Advanced Inputs",
    category: "Tactile",
    gesture: "Type",
    tone: "night",
    tier: "premium",
    description:
      "Rich block composer with caret-triggered @person, #issue, and /slash autocomplete menus, inline formatting toolbar, safe DOM chips, and Markdown preview.",
    usage: `import ProMentionDocEditor from "@/components/premium/pro-mention-doc-editor";

export default function Example() {
  return <ProMentionDocEditor />;
}`,
    propsTable: [
      { name: "people", type: "MentionItem[]", default: "4 team members", description: "Directory items suggested when typing @." },
      { name: "issues", type: "MentionItem[]", default: "4 tracked issues", description: "Issue references suggested when typing #." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Sets editor and formatting toolbar read-only." },
    ],
    Preview: lazy(() => import("./premium/pro-mention-doc-editor")),
  },
  {
    slug: "pro-gradient-contrast-studio",
    name: "Gradient & WCAG Contrast Studio",
    group: "Unique · Advanced Inputs",
    category: "Remix",
    gesture: "Drag",
    tone: "night",
    tier: "premium",
    description:
      "Multi-stop linear/radial/conic gradient studio with draggable rail stops, rotary angle dial, live WCAG 2.1 AA/AAA luminance auditing, and CSS copy.",
    usage: `import ProGradientContrastStudio from "@/components/premium/pro-gradient-contrast-studio";

export default function Example() {
  return <ProGradientContrastStudio />;
}`,
    propsTable: [
      { name: "value", type: "GradientValue", default: "Uncontrolled", description: "Controlled gradient type, angle, and color stops." },
      { name: "onChange", type: "(next: GradientValue) => void", default: "—", description: "Fires whenever angle, mode, or stops change." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables stop dragging and angle dial." },
    ],
    Preview: lazy(() => import("./premium/pro-gradient-contrast-studio")),
  },
  {
    slug: "pro-webgl-aurora-hero",
    name: "WebGL Aurora Shader Hero",
    group: "Unique · Marketing Sections",
    category: "Experimental",
    gesture: "Hover",
    tone: "night",
    tier: "premium",
    description:
      "Domain-warped GLSL WebGL aurora shader hero with pointer turbulence, live Solar/Polar/Obsidian palettes, CSS fallback, and offscreen RAF pause.",
    usage: `import ProWebglAuroraHero from "@/components/premium/pro-webgl-aurora-hero";

export default function Example() {
  return <ProWebglAuroraHero defaultPalette="solar" />;
}`,
    propsTable: [
      { name: "palette", type: '"solar" | "polar" | "obsidian"', default: "Uncontrolled", description: "Controlled shader palette preset." },
      { name: "defaultPalette", type: "AuroraPaletteId", default: '"solar"', description: "Initial aurora palette when uncontrolled." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Locks palette controls and CTA interaction." },
    ],
    Preview: lazy(() => import("./premium/pro-webgl-aurora-hero")),
  },
  {
    slug: "pro-particle-text-hero",
    name: "Particle Text Morph Hero",
    group: "Unique · Marketing Sections",
    category: "Experimental",
    gesture: "Hover",
    tone: "night",
    tier: "premium",
    description:
      "Interactive HiDPI canvas sampling bold typography into ~860 spring-physics particles that scatter from pointer shockwaves and morph between headlines.",
    usage: `import ProParticleTextHero from "@/components/premium/pro-particle-text-hero";

export default function Example() {
  return <ProParticleTextHero words={["NUDGE", "FLUID", "CRAFT", "PRO"]} />;
}`,
    propsTable: [
      { name: "words", type: "string[]", default: '["NUDGE","FLUID","CRAFT","PRO"]', description: "Sequence of headline words morphed by particles." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables shockwaves and word switching." },
      { name: "onRetry", type: "() => void", default: "—", description: "Retry handler in error state." },
    ],
    Preview: lazy(() => import("./premium/pro-particle-text-hero")),
  },
  {
    slug: "pro-scroll-story-stage",
    name: "Scroll-Pinned Story Section",
    group: "Unique · Marketing Sections",
    category: "Remix",
    gesture: "Scroll",
    tone: "night",
    tier: "premium",
    description:
      "Self-contained scroll-driven narrative with sticky synchronized technical stage diagrams across 4 interactive chapters, progress rail, and keyboard nav.",
    usage: `import ProScrollStoryStage from "@/components/premium/pro-scroll-story-stage";

export default function Example() {
  return <ProScrollStoryStage defaultChapter="capture" />;
}`,
    propsTable: [
      { name: "chapters", type: "StoryChapter[]", default: "4 product chapters", description: "Ordered narrative chapters synced to the pinned stage." },
      { name: "defaultChapter", type: "StoryChapterId", default: '"capture"', description: "Initial active chapter identifier." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Locks chapter navigation and diagram interactions." },
    ],
    Preview: lazy(() => import("./premium/pro-scroll-story-stage")),
  },
  {
    slug: "pro-spotlight-bento-engine",
    name: "Specular Spotlight Bento Grid",
    group: "Unique · Marketing Sections",
    category: "Tactile",
    gesture: "Hover",
    tone: "night",
    tier: "premium",
    description:
      "Zero-re-render cross-card specular border illumination bento grid housing 4 live interactive micro-widgets (guardrails, P95 bars, queue counter, deploy).",
    usage: `import ProSpotlightBentoEngine from "@/components/premium/pro-spotlight-bento-engine";

export default function Example() {
  return <ProSpotlightBentoEngine />;
}`,
    propsTable: [
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables embedded cell widgets." },
      { name: "onRetry", type: "() => void", default: "—", description: "Retry callback when error state is active." },
    ],
    Preview: lazy(() => import("./premium/pro-spotlight-bento-engine")),
  },
  {
    slug: "pro-kinetic-pricing-matrix",
    name: "Kinetic Pricing Table",
    group: "Unique · Marketing Sections",
    category: "Tactile",
    gesture: "Drag",
    tone: "night",
    tier: "premium",
    description:
      "Three-tier pricing matrix with monthly/annual spring morph, interactive 1-50 team seat slider, 60fps interpolated price rolls, currency switch, and comparison.",
    usage: `import ProKineticPricingMatrix from "@/components/premium/pro-kinetic-pricing-matrix";

export default function Example() {
  return <ProKineticPricingMatrix defaultBilling="annual" defaultSeats={12} />;
}`,
    propsTable: [
      { name: "defaultBilling", type: '"monthly" | "annual"', default: '"annual"', description: "Initial billing cadence toggle." },
      { name: "defaultSeats", type: "number", default: "12", description: "Initial team seat count on the pricing slider." },
      { name: "defaultCurrency", type: '"USD" | "EUR" | "GBP"', default: '"USD"', description: "Initial displayed currency." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
    ],
    Preview: lazy(() => import("./premium/pro-kinetic-pricing-matrix")),
  },

  // =========================================================================
  // BATCH 5 — Marketing Sections (3) + Motion & Micro-interactions (7)
  // =========================================================================
  {
    slug: "pro-3d-testimonial-wall",
    name: "3D Perspective Testimonial Marquee",
    group: "Unique · Marketing Sections",
    category: "Experimental",
    gesture: "Hover",
    tone: "night",
    tier: "premium",
    description:
      "Isometric 3D tilted 3-lane vertical infinite testimonial marquee with hover-to-pause lanes, 3D/Flat projection toggle, and click-to-spotlight quote sheet.",
    usage: `import Pro3DTestimonialWall from "@/components/premium/pro-3d-testimonial-wall";

export default function Example() {
  return <Pro3DTestimonialWall defaultViewMode="3d" />;
}`,
    propsTable: [
      { name: "testimonials", type: "TestimonialItem[]", default: "Curated quotes", description: "Testimonials distributed across the 3 opposing lanes." },
      { name: "defaultViewMode", type: '"3d" | "flat"', default: '"3d"', description: "Initial isometric vs flat marquee perspective." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Pauses marquee interaction and spotlight sheet." },
    ],
    Preview: lazy(() => import("./premium/pro-3d-testimonial-wall")),
  },
  {
    slug: "pro-live-code-sandbox",
    name: "Live Code & Preview Playground",
    group: "Unique · Marketing Sections",
    category: "Tactile",
    gesture: "Type",
    tone: "night",
    tier: "premium",
    description:
      "Split interactive code editor and live preview workbench with 3 presets, safe zero-eval prop parser, instant spring preview updates, and event console.",
    usage: `import ProLiveCodeSandbox from "@/components/premium/pro-live-code-sandbox";

export default function Example() {
  return <ProLiveCodeSandbox defaultPreset="spring-cta" />;
}`,
    propsTable: [
      { name: "defaultPreset", type: '"spring-cta" | "telemetry-pill" | "status-badge"', default: '"spring-cta"', description: "Initial preset loaded into editor and preview." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
      { name: "disabled", type: "boolean", default: "false", description: "Sets code editor and controls read-only." },
      { name: "onRetry", type: "() => void", default: "—", description: "Retry handler in error state." },
    ],
    Preview: lazy(() => import("./premium/pro-live-code-sandbox")),
  },
  {
    slug: "pro-scroll-device-showcase",
    name: "Scroll-Driven 3D Device Showcase",
    group: "Unique · Marketing Sections",
    category: "Experimental",
    gesture: "Scroll",
    tone: "night",
    tier: "premium",
    description:
      "Bidirectional scroll & scrub showcase smoothly rotating a 3D hardware bezel from isometric angle to upright workstation across 3 live interactive screens.",
    usage: `import ProScrollDeviceShowcase from "@/components/premium/pro-scroll-device-showcase";

export default function Example() {
  return <ProScrollDeviceShowcase />;
}`,
    propsTable: [
      { name: "screens", type: "DeviceScreenSpec[]", default: "3 product screens", description: "Interactive screen definitions rendered inside the bezel." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
      { name: "disabled", type: "boolean", default: "false", description: "Locks scrub bar and screen switching." },
      { name: "onRetry", type: "() => void", default: "—", description: "Retry callback when error state is active." },
    ],
    Preview: lazy(() => import("./premium/pro-scroll-device-showcase")),
  },
  {
    slug: "pro-cipher-decode-reveal",
    name: "Cipher Text Decode Reveal",
    group: "Unique · Motion & Micro-interactions",
    category: "Experimental",
    gesture: "Press",
    tone: "night",
    tier: "premium",
    description:
      "Multi-mode cryptographic text reveal (Glyphs, Binary, Hex) with Left-to-Right and Center-Out wavefront sweeps, zero-jitter monospace cells, and replay.",
    usage: `import ProCipherDecodeReveal from "@/components/premium/pro-cipher-decode-reveal";

export default function Example() {
  return <ProCipherDecodeReveal defaultMode="glyphs" defaultSpeed="medium" />;
}`,
    propsTable: [
      { name: "phrases", type: "string[]", default: "Curated headlines", description: "Preset phrases cycled or decoded." },
      { name: "defaultMode", type: '"glyphs" | "binary" | "hex"', default: '"glyphs"', description: "Cipher alphabet used during scramble sweep." },
      { name: "defaultSpeed", type: '"fast" | "medium" | "dramatic"', default: '"medium"', description: "Wavefront reveal cadence." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
    ],
    Preview: lazy(() => import("./premium/pro-cipher-decode-reveal")),
  },
  {
    slug: "pro-mechanical-odometer",
    name: "Mechanical Odometer Ticker",
    group: "Unique · Motion & Micro-interactions",
    category: "Tactile",
    gesture: "Press",
    tone: "night",
    tier: "premium",
    description:
      "Per-digit vertical 0-9 spring drum odometer with cylindrical reel shading, currency/latency/uptime formats, manual steppers, and live feed tick mode.",
    usage: `import ProMechanicalOdometer from "@/components/premium/pro-mechanical-odometer";

export default function Example() {
  return <ProMechanicalOdometer defaultFormat="revenue" />;
}`,
    propsTable: [
      { name: "value", type: "number", default: "Uncontrolled", description: "Controlled numeric value rolled across digit reels." },
      { name: "defaultFormat", type: '"revenue" | "latency" | "uptime"', default: '"revenue"', description: "Initial numeric formatting style." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables steppers and live tick toggle." },
    ],
    Preview: lazy(() => import("./premium/pro-mechanical-odometer")),
  },
  {
    slug: "pro-shared-element-cards",
    name: "Shared-Element Expanding Cards",
    group: "Unique · Motion & Micro-interactions",
    category: "Tactile",
    gesture: "Press",
    tone: "night",
    tier: "premium",
    description:
      "Interruptible LayoutGroup shared-element card grid morphing container, emblem, badge, and title smoothly into an editorial detail sheet with Escape close.",
    usage: `import ProSharedElementCards from "@/components/premium/pro-shared-element-cards";

export default function Example() {
  return <ProSharedElementCards />;
}`,
    propsTable: [
      { name: "items", type: "SharedElementCardItem[]", default: "4 editorial cards", description: "Cards rendered in the shared-element grid." },
      { name: "activeId", type: "string | null", default: "Uncontrolled", description: "Controlled expanded card identifier." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Prevents card expansion and bookmarking." },
    ],
    Preview: lazy(() => import("./premium/pro-shared-element-cards")),
  },
  {
    slug: "pro-spring-swipe-stack",
    name: "Physics Swipeable Card Stack",
    group: "Unique · Motion & Micro-interactions",
    category: "Tactile",
    gesture: "Drag",
    tone: "night",
    tier: "premium",
    description:
      "2D spring-draggable decision card stack with live KEEP / PASS / SUPER directional stamps, velocity throw-off, full undo stack, and keyboard shortcuts.",
    usage: `import ProSpringSwipeStack from "@/components/premium/pro-spring-swipe-stack";

export default function Example() {
  return <ProSpringSwipeStack />;
}`,
    propsTable: [
      { name: "cards", type: "SwipeCardItem[]", default: "5 review cards", description: "Ordered cards dealt onto the physics stack." },
      { name: "onDecision", type: "(record: SwipeDecisionRecord) => void", default: "—", description: "Fired when a card is swiped keep, pass, or super." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables card dragging and action buttons." },
    ],
    Preview: lazy(() => import("./premium/pro-spring-swipe-stack")),
  },
  {
    slug: "pro-holographic-foil-card",
    name: "Holographic Foil Tilt Card",
    group: "Unique · Motion & Micro-interactions",
    category: "Experimental",
    gesture: "Hover",
    tone: "night",
    tier: "premium",
    description:
      "Zero-re-render 3D perspective spring tilt card with prismatic diffraction foil sheen, moving specular hotspot glare, micro-etching, and 3 metallic finishes.",
    usage: `import ProHolographicFoilCard from "@/components/premium/pro-holographic-foil-card";

export default function Example() {
  return <ProHolographicFoilCard defaultFinish="prism" />;
}`,
    propsTable: [
      { name: "finish", type: '"prism" | "obsidian-gold" | "liquid-chrome"', default: "Uncontrolled", description: "Controlled metallic foil finish." },
      { name: "defaultFinish", type: "HolographicFinish", default: '"prism"', description: "Initial metallic finish when uncontrolled." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables tilt inspection and finish switcher." },
    ],
    Preview: lazy(() => import("./premium/pro-holographic-foil-card")),
  },
  {
    slug: "pro-fluid-ink-cursor",
    name: "Fluid Velocity Ink Cursor Trail",
    group: "Unique · Motion & Micro-interactions",
    category: "Experimental",
    gesture: "Hover",
    tone: "night",
    tier: "premium",
    description:
      "60fps HiDPI canvas spring-chain quadratic Bezier ribbon trail widening with pointer velocity, click droplet splashes, Lissajous auto-orbit, and 3 palettes.",
    usage: `import ProFluidInkCursor from "@/components/premium/pro-fluid-ink-cursor";

export default function Example() {
  return <ProFluidInkCursor defaultPalette="ember" defaultAutoOrbit />;
}`,
    propsTable: [
      { name: "defaultPalette", type: '"ember" | "cobalt" | "graphite"', default: '"ember"', description: "Initial ink ribbon color palette." },
      { name: "defaultAutoOrbit", type: "boolean", default: "true", description: "Runs a gentle Lissajous ribbon orbit while idle." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Controls loading, empty, or error fallback state." },
      { name: "disabled", type: "boolean", default: "false", description: "Disables pointer trail and palette controls." },
    ],
    Preview: lazy(() => import("./premium/pro-fluid-ink-cursor")),
  },
  {
    slug: "pro-hold-confirm-burst",
    name: "Hold-to-Confirm Particle Burst",
    group: "Unique · Motion & Micro-interactions",
    category: "Tactile",
    gesture: "Press",
    tone: "night",
    tier: "premium",
    description:
      "Tactile hold-to-confirm detonator with synchronized SVG ring + interior fill, escalating jitter, interruptible spring rollback, and 60fps particle explosion.",
    usage: `import ProHoldConfirmBurst from "@/components/premium/pro-hold-confirm-burst";

export default function Example() {
  return <ProHoldConfirmBurst label="Hold to Deploy to Prod" holdDurationMs={1150} />;
}`,
    propsTable: [
      { name: "label", type: "string", default: '"Hold to Deploy to Prod"', description: "Primary action prompt on the hold button." },
      { name: "holdDurationMs", type: "number", default: "1150", description: "Milliseconds required to trigger confirmation burst." },
      { name: "onConfirm", type: "() => void", default: "—", description: "Callback fired when hold reaches 100%." },
      { name: "state", type: '"ready" | "loading" | "empty" | "error"', default: '"ready"', description: "Drives loading, empty, or error views." },
    ],
    Preview: lazy(() => import("./premium/pro-hold-confirm-burst")),
  },
];
