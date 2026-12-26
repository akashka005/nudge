"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  ArrowRight,
  Check,
  ChevronRight,
  Command,
  CornerDownLeft,
  Eye,
  GitBranch,
  Globe,
  KeyRound,
  Layers,
  Palette,
  RefreshCw,
  Rocket,
  Search,
  Shield,
  Sparkles,
  Terminal,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type CommandPageId =
  | "root"
  | "deployments"
  | "theme-studio"
  | "team-roles"
  | "api-keys"
  | (string & {});

export type CommandItemTone = "default" | "accent" | "success" | "warning";

export interface CommandPaletteItem {
  id: string;
  label: string;
  subtitle: string;
  category: string;
  keywords?: string[];
  shortcut?: string[];
  iconName:
    | "rocket"
    | "palette"
    | "users"
    | "key"
    | "activity"
    | "zap"
    | "branch"
    | "refresh"
    | "terminal"
    | "globe"
    | "sparkles"
    | "layers"
    | "shield"
    | "user-plus";
  /** When set, selecting this command pushes the target page onto the stack. */
  childrenPageId?: CommandPageId;
  badge?: string;
  tone?: CommandItemTone;
  preview: {
    summary: string;
    endpoint?: string;
    scope: string;
    latency: string;
    swatch?: string[];
    impact: "Instant" | "Safe" | "Elevated";
  };
}

export interface CommandPalettePage {
  id: CommandPageId;
  title: string;
  placeholder: string;
  items: CommandPaletteItem[];
}

export interface ExecutedCommandRecord {
  id: string;
  label: string;
  pageTitle: string;
  seq: number;
}

export interface ProNestedCommandStudioProps {
  pages?: Record<string, CommandPalettePage>;
  pageStack?: CommandPageId[];
  defaultPageStack?: CommandPageId[];
  onPageStackChange?: (stack: CommandPageId[]) => void;
  query?: string;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  previewOpen?: boolean;
  defaultPreviewOpen?: boolean;
  onPreviewOpenChange?: (open: boolean) => void;
  onExecuteCommand?: (item: CommandPaletteItem, page: CommandPalettePage) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const DEFAULT_PAGES: Record<string, CommandPalettePage> = {
  root: {
    id: "root",
    title: "Root",
    placeholder: "Type a command or jump into a studio…",
    items: [
      {
        id: "nav-deployments",
        label: "Deployments",
        subtitle: "Inspect builds, promote production & rollback releases",
        category: "Workspaces",
        keywords: ["release", "prod", "vercel", "ship", "ci"],
        shortcut: ["G", "D"],
        iconName: "rocket",
        childrenPageId: "deployments",
        badge: "4 live",
        tone: "accent",
        preview: {
          summary:
            "Open nested release queue for production, staging, and preview environments.",
          endpoint: "studio://deployments/queue",
          scope: "infra:write",
          latency: "14ms",
          impact: "Safe",
        },
      },
      {
        id: "nav-theme-studio",
        label: "Theme Studio",
        subtitle: "Switch surfaces, accent tokens & spring physics curves",
        category: "Workspaces",
        keywords: ["dark", "light", "color", "tokens", "motion"],
        shortcut: ["G", "T"],
        iconName: "palette",
        childrenPageId: "theme-studio",
        badge: "4 presets",
        preview: {
          summary:
            "Configure live design tokens, surface contrast profiles, and motion damping.",
          endpoint: "studio://theme/tokens",
          scope: "ui:prefs",
          latency: "2ms",
          swatch: ["#0c0c0e", "#f75001", "#38bdf8", "#fafafa"],
          impact: "Instant",
        },
      },
      {
        id: "nav-team-roles",
        label: "Team Roles",
        subtitle: "Manage workspace seats, RBAC policies & SSO invites",
        category: "Workspaces",
        keywords: ["members", "rbac", "admin", "permissions", "invite"],
        shortcut: ["G", "R"],
        iconName: "users",
        childrenPageId: "team-roles",
        badge: "12 seats",
        preview: {
          summary:
            "Inspect operator roles, MFA enforcement, and granular environment permissions.",
          endpoint: "studio://org/members",
          scope: "org:admin",
          latency: "28ms",
          impact: "Safe",
        },
      },
      {
        id: "nav-api-keys",
        label: "API Keys",
        subtitle: "Rotate scoped production tokens & inspect usage quotas",
        category: "Workspaces",
        keywords: ["secrets", "tokens", "auth", "credentials", "rotate"],
        shortcut: ["G", "K"],
        iconName: "key",
        childrenPageId: "api-keys",
        badge: "3 active",
        tone: "warning",
        preview: {
          summary:
            "View signed key prefixes, expiration windows, and zero-downtime rotation.",
          endpoint: "studio://security/keys",
          scope: "sec:rotate",
          latency: "19ms",
          impact: "Elevated",
        },
      },
      {
        id: "cmd-edge-purge",
        label: "Purge Global Edge Cache",
        subtitle: "Invalidate CDN tags across 34 regions instantaneously",
        category: "Quick Actions",
        keywords: ["cdn", "cache", "flush", "revalidate"],
        shortcut: ["⌘", "⇧", "P"],
        iconName: "zap",
        badge: "34 PoPs",
        preview: {
          summary:
            "Broadcasts a soft tag invalidation event across all active edge PoPs without cold starts.",
          endpoint: "POST /v2/edge/purge",
          scope: "edge:purge",
          latency: "92ms",
          impact: "Elevated",
        },
      },
      {
        id: "cmd-live-traces",
        label: "Open Live Telemetry Tail",
        subtitle: "Attach streaming span inspector to production traffic",
        category: "Quick Actions",
        keywords: ["logs", "otel", "metrics", "latency"],
        shortcut: ["⌘", "L"],
        iconName: "activity",
        preview: {
          summary:
            "Streams P95/P99 request spans and error budgets directly to the console drawer.",
          endpoint: "wss://telemetry.nudge.dev",
          scope: "obs:read",
          latency: "11ms",
          impact: "Instant",
        },
      },
    ],
  },
  deployments: {
    id: "deployments",
    title: "Deployments",
    placeholder: "Filter builds, commits, or release actions…",
    items: [
      {
        id: "dep-promote-prod",
        label: "Promote v4.18.2 to Production",
        subtitle: "main · sha 9f3c2a1 · 0 regressions across 412 checks",
        category: "Active Releases",
        keywords: ["ship", "release", "live", "canary"],
        shortcut: ["⌘", "⏎"],
        iconName: "rocket",
        badge: "Ready",
        tone: "success",
        preview: {
          summary:
            "Atomically shifts 100% of production traffic to build v4.18.2 with instant fallback.",
          endpoint: "POST /v2/deploy/promote",
          scope: "deploy:prod",
          latency: "180ms",
          impact: "Elevated",
        },
      },
      {
        id: "dep-rollback",
        label: "Instant Rollback to v4.17.9",
        subtitle: "Last verified green snapshot · 3h ago · us-east-1",
        category: "Active Releases",
        keywords: ["revert", "undo", "previous", "incident"],
        shortcut: ["⌘", "R"],
        iconName: "refresh",
        badge: "Verified",
        tone: "warning",
        preview: {
          summary:
            "Re-points edge routing aliases to immutable artifact v4.17.9 in under 300ms.",
          endpoint: "POST /v2/deploy/rollback",
          scope: "deploy:prod",
          latency: "210ms",
          impact: "Elevated",
        },
      },
      {
        id: "dep-preview-branch",
        label: "Inspect feat/spatial-dock Preview",
        subtitle: "pr-842 · preview.nudge.dev · Lighthouse 100",
        category: "Preview Channels",
        keywords: ["pr", "branch", "staging", "url"],
        shortcut: ["O"],
        iconName: "branch",
        badge: "PR #842",
        preview: {
          summary:
            "Opens isolated ephemeral deployment with seeded fixtures and trace header enabled.",
          endpoint: "https://pr-842.preview.nudge.dev",
          scope: "deploy:read",
          latency: "16ms",
          impact: "Safe",
        },
      },
      {
        id: "dep-stream-logs",
        label: "Tail Build Pipeline Logs",
        subtitle: "Turbopack worker #4 · 1.8s compile · 0 warnings",
        category: "Diagnostics",
        keywords: ["console", "stdout", "errors", "build"],
        shortcut: ["L"],
        iconName: "terminal",
        preview: {
          summary:
            "Attaches live ANSI build output and bundle size diff breakdown for the active commit.",
          endpoint: "wss://builds.nudge.dev/9f3c2a1",
          scope: "logs:read",
          latency: "9ms",
          impact: "Instant",
        },
      },
    ],
  },
  "theme-studio": {
    id: "theme-studio",
    title: "Theme Studio",
    placeholder: "Search surfaces, accent palettes, or motion presets…",
    items: [
      {
        id: "theme-obsidian",
        label: "Obsidian Carbon Surface",
        subtitle: "Deep OLED #0c0c0e canvas with crisp 8.5% hairline borders",
        category: "Color Surfaces",
        keywords: ["dark", "oled", "black", "carbon"],
        shortcut: ["1"],
        iconName: "palette",
        badge: "Active",
        tone: "accent",
        preview: {
          summary:
            "Applies low-glare studio surface tokens tuned for prolonged engineering sessions.",
          scope: "theme:surface",
          latency: "1ms",
          swatch: ["#000000", "#0c0c0e", "#1c1c21", "#f75001"],
          impact: "Instant",
        },
      },
      {
        id: "theme-editorial",
        label: "Paper Editorial Daylight",
        subtitle: "Warm crisp #ffffff surfaces with high-contrast #09090b ink",
        category: "Color Surfaces",
        keywords: ["light", "paper", "bright", "day"],
        shortcut: ["2"],
        iconName: "sparkles",
        preview: {
          summary:
            "Switches CSS custom properties to AAA contrast daylight tokens with crisp depth.",
          scope: "theme:surface",
          latency: "1ms",
          swatch: ["#f7f7f9", "#ffffff", "#e7e7ec", "#f75001"],
          impact: "Instant",
        },
      },
      {
        id: "theme-spring-snappy",
        label: "Motion Curve: Snappy Tactile",
        subtitle: "stiffness 540 · damping 34 · mass 0.72 — zero overshoot",
        category: "Physics Presets",
        keywords: ["spring", "animation", "fast", "velocity"],
        shortcut: ["M"],
        iconName: "layers",
        badge: "540 / 34",
        preview: {
          summary:
            "Tightens interactive micro-transitions across menus, docks, and modal transitions.",
          scope: "motion:preset",
          latency: "1ms",
          impact: "Instant",
        },
      },
      {
        id: "theme-high-contrast",
        label: "Enable WCAG AAA Border Boost",
        subtitle: "Increases divider luminance & focus outline visibility",
        category: "Accessibility",
        keywords: ["a11y", "contrast", "focus", "borders"],
        shortcut: ["A"],
        iconName: "globe",
        preview: {
          summary:
            "Amplifies hairline borders and focus rings to exceed 7:1 contrast ratios across panels.",
          scope: "a11y:contrast",
          latency: "1ms",
          impact: "Instant",
        },
      },
    ],
  },
  "team-roles": {
    id: "team-roles",
    title: "Team Roles",
    placeholder: "Search collaborators or RBAC permissions…",
    items: [
      {
        id: "role-maya",
        label: "Maya Chen · Principal Engineer",
        subtitle: "Owner · Hardware Passkey MFA · Last active 2m ago",
        category: "Core Operators",
        keywords: ["owner", "admin", "maya", "passkey"],
        shortcut: ["E"],
        iconName: "shield",
        badge: "Owner",
        tone: "success",
        preview: {
          summary:
            "Full production promotion, billing, and key rotation privileges with YubiKey bound.",
          endpoint: "org/members/usr_maya",
          scope: "role:owner",
          latency: "22ms",
          impact: "Safe",
        },
      },
      {
        id: "role-devon",
        label: "Devon Brooks · Staff Infra",
        subtitle: "Maintainer · Prod Deploy & Edge Routing · SSO Verified",
        category: "Core Operators",
        keywords: ["infra", "devon", "maintainer", "sre"],
        shortcut: ["E"],
        iconName: "users",
        badge: "Maintainer",
        preview: {
          summary:
            "Can promote builds, inspect telemetry spans, and manage edge firewall rules.",
          endpoint: "org/members/usr_devon",
          scope: "role:maintainer",
          latency: "24ms",
          impact: "Safe",
        },
      },
      {
        id: "role-sora",
        label: "Sora Takahashi · Design Systems",
        subtitle: "Editor · Preview Channels & Token Studio · Active",
        category: "Core Operators",
        keywords: ["design", "sora", "editor", "tokens"],
        shortcut: ["E"],
        iconName: "palette",
        badge: "Editor",
        preview: {
          summary:
            "Read/write access to preview deployments, component libraries, and theme tokens.",
          endpoint: "org/members/usr_sora",
          scope: "role:editor",
          latency: "20ms",
          impact: "Safe",
        },
      },
      {
        id: "role-invite",
        label: "Invite Collaborator via Magic Link",
        subtitle: "Generate 24h single-use seat invite with scoped RBAC",
        category: "Provisioning",
        keywords: ["add", "seat", "new", "member"],
        shortcut: ["⌘", "I"],
        iconName: "user-plus",
        tone: "accent",
        preview: {
          summary:
            "Creates an expiring invite link pre-bound to Editor or Maintainer workspace scopes.",
          endpoint: "POST /v2/org/invites",
          scope: "org:invite",
          latency: "35ms",
          impact: "Safe",
        },
      },
    ],
  },
  "api-keys": {
    id: "api-keys",
    title: "API Keys",
    placeholder: "Search tokens, scopes, or rotation tasks…",
    items: [
      {
        id: "key-prod-ingest",
        label: "sk_live_9f2a…4d8c · Telemetry Ingest",
        subtitle: "Write-only · 14.2k req/min · Expires in 82 days",
        category: "Active Tokens",
        keywords: ["production", "secret", "ingest", "live"],
        shortcut: ["C"],
        iconName: "key",
        badge: "Live",
        tone: "success",
        preview: {
          summary:
            "Copies masked reference ID or triggers dual-key grace rotation for zero-downtime swap.",
          endpoint: "sec/keys/key_9f2a",
          scope: "telemetry:write",
          latency: "17ms",
          impact: "Safe",
        },
      },
      {
        id: "key-ci-runner",
        label: "rk_ci_7b1e…90a2 · GitHub Deploy Bot",
        subtitle: "Preview & Production · IP-pinned · Last used 6m ago",
        category: "Active Tokens",
        keywords: ["ci", "github", "actions", "deploy"],
        shortcut: ["C"],
        iconName: "terminal",
        badge: "CI/CD",
        preview: {
          summary:
            "Short-lived OIDC-exchanged runner credential restricted to signed main branch commits.",
          endpoint: "sec/keys/key_7b1e",
          scope: "deploy:ci",
          latency: "19ms",
          impact: "Safe",
        },
      },
      {
        id: "key-rotate-all",
        label: "Rotate All Read-Scoped Keys",
        subtitle: "Issues overlapping 24h replacement keys & notifies owners",
        category: "Security Operations",
        keywords: ["revoke", "cycle", "security", "emergency"],
        shortcut: ["⌘", "⇧", "K"],
        iconName: "shield",
        badge: "24h grace",
        tone: "warning",
        preview: {
          summary:
            "Generates replacement tokens while honoring old signatures for 24h to prevent outages.",
          endpoint: "POST /v2/security/rotate",
          scope: "sec:admin",
          latency: "140ms",
          impact: "Elevated",
        },
      },
    ],
  },
};

function renderIcon(name: CommandPaletteItem["iconName"], size = 14): ReactNode {
  switch (name) {
    case "rocket":
      return <Rocket size={size} aria-hidden="true" />;
    case "palette":
      return <Palette size={size} aria-hidden="true" />;
    case "users":
      return <Users size={size} aria-hidden="true" />;
    case "key":
      return <KeyRound size={size} aria-hidden="true" />;
    case "activity":
      return <Activity size={size} aria-hidden="true" />;
    case "zap":
      return <Zap size={size} aria-hidden="true" />;
    case "branch":
      return <GitBranch size={size} aria-hidden="true" />;
    case "refresh":
      return <RefreshCw size={size} aria-hidden="true" />;
    case "terminal":
      return <Terminal size={size} aria-hidden="true" />;
    case "globe":
      return <Globe size={size} aria-hidden="true" />;
    case "sparkles":
      return <Sparkles size={size} aria-hidden="true" />;
    case "layers":
      return <Layers size={size} aria-hidden="true" />;
    case "shield":
      return <Shield size={size} aria-hidden="true" />;
    case "user-plus":
      return <UserPlus size={size} aria-hidden="true" />;
  }
}

interface FuzzyMatchResult {
  score: number;
  indices: number[];
}

/** Deterministic subsequence fuzzy matcher with consecutive & word-boundary bonuses. */
function computeFuzzyMatch(query: string, text: string): FuzzyMatchResult | null {
  const q = query.trim().toLowerCase();
  if (!q) return { score: 0, indices: [] };

  const target = text.toLowerCase();
  const indices: number[] = [];
  let qi = 0;
  let score = 0;
  let streak = 0;

  for (let ti = 0; ti < target.length && qi < q.length; ti++) {
    if (target[ti] === q[qi]) {
      indices.push(ti);
      streak += 1;
      score += 10 + streak * 6;
      if (ti === 0) score += 18;
      else if (/[\s\-_/.·]/.test(target[ti - 1] ?? "")) score += 12;
      qi += 1;
    } else {
      streak = 0;
    }
  }

  if (qi < q.length) return null;
  // Prefer tighter spans and shorter labels
  const span =
    indices.length > 1
      ? (indices[indices.length - 1] ?? 0) - (indices[0] ?? 0)
      : 0;
  score -= span * 0.5 + target.length * 0.1;
  return { score, indices };
}

function HighlightedText({
  text,
  indices,
}: {
  text: string;
  indices: number[];
}) {
  if (indices.length === 0) return <>{text}</>;
  const matchSet = new Set(indices);
  return (
    <>
      {Array.from(text).map((ch, idx) =>
        matchSet.has(idx) ? (
          <mark
            key={idx}
            className="rounded-[2px] bg-[var(--accent-soft)] px-[0.5px] font-semibold text-[var(--accent)]"
          >
            {ch}
          </mark>
        ) : (
          <span key={idx}>{ch}</span>
        ),
      )}
    </>
  );
}

interface RankedItem {
  item: CommandPaletteItem;
  labelIndices: number[];
  subtitleIndices: number[];
  score: number;
}

export function ProNestedCommandStudio({
  pages = DEFAULT_PAGES,
  pageStack: controlledStack,
  defaultPageStack = ["root"],
  onPageStackChange,
  query: controlledQuery,
  defaultQuery = "",
  onQueryChange,
  previewOpen: controlledPreviewOpen,
  defaultPreviewOpen = true,
  onPreviewOpenChange,
  onExecuteCommand,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProNestedCommandStudioProps) {
  const uid = useId();
  const { reduced, spring, snappy } = useProMotion();

  const [pageStack, setPageStack] = useControllable<CommandPageId[]>(
    controlledStack,
    defaultPageStack,
    onPageStackChange,
  );
  const [query, setQuery] = useControllable<string>(
    controlledQuery,
    defaultQuery,
    onQueryChange,
  );
  const [previewOpen, setPreviewOpen] = useControllable<boolean>(
    controlledPreviewOpen,
    defaultPreviewOpen,
    onPreviewOpenChange,
  );

  const [navDirection, setNavDirection] = useState<1 | -1>(1);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [lastExecuted, setLastExecuted] = useState<ExecutedCommandRecord | null>(
    null,
  );

  const inputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const execSeqRef = useRef<number>(0);

  const currentPageId = pageStack[pageStack.length - 1] ?? "root";
  const currentPage: CommandPalettePage = useMemo(() => {
    const fallbackPage = Object.values(pages)[0];
    return (
      pages[currentPageId] ??
      pages.root ??
      fallbackPage ?? {
        id: "root",
        title: "Root",
        placeholder: "Type a command…",
        items: [],
      }
    );
  }, [pages, currentPageId]);

  const rankedItems = useMemo<RankedItem[]>(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      return currentPage.items.map((item, idx) => ({
        item,
        labelIndices: [],
        subtitleIndices: [],
        score: -idx,
      }));
    }

    const matches: RankedItem[] = [];
    for (const item of currentPage.items) {
      const labelMatch = computeFuzzyMatch(trimmed, item.label);
      const subMatch = computeFuzzyMatch(trimmed, item.subtitle);
      const kwScore = (item.keywords ?? []).reduce((best, kw) => {
        const res = computeFuzzyMatch(trimmed, kw);
        return res ? Math.max(best, res.score * 0.7) : best;
      }, -Infinity);

      const bestScore = Math.max(
        labelMatch ? labelMatch.score * 1.4 : -Infinity,
        subMatch ? subMatch.score * 0.85 : -Infinity,
        kwScore,
      );

      if (bestScore > -Infinity) {
        matches.push({
          item,
          labelIndices: labelMatch?.indices ?? [],
          subtitleIndices: subMatch?.indices ?? [],
          score: bestScore,
        });
      }
    }

    matches.sort((a, b) => b.score - a.score);
    return matches;
  }, [currentPage.items, query]);

  const safeActiveIndex =
    rankedItems.length === 0
      ? -1
      : Math.min(Math.max(activeIndex, 0), rankedItems.length - 1);

  const activeEntry =
    safeActiveIndex >= 0 ? rankedItems[safeActiveIndex] ?? null : null;

  const pushPage = useCallback(
    (nextPageId: CommandPageId) => {
      if (!pages[nextPageId]) return;
      setNavDirection(1);
      setPageStack((prev) => [...prev, nextPageId]);
      setQuery("");
      setActiveIndex(0);
      inputRef.current?.focus();
    },
    [pages, setPageStack, setQuery],
  );

  const popToDepth = useCallback(
    (targetLength: number) => {
      const clamped = Math.max(1, targetLength);
      if (clamped >= pageStack.length) return;
      setNavDirection(-1);
      setPageStack((prev) => prev.slice(0, clamped));
      setQuery("");
      setActiveIndex(0);
      inputRef.current?.focus();
    },
    [pageStack.length, setPageStack, setQuery],
  );

  const executeItem = useCallback(
    (item: CommandPaletteItem) => {
      if (disabled) return;
      if (item.childrenPageId && pages[item.childrenPageId]) {
        pushPage(item.childrenPageId);
        return;
      }
      execSeqRef.current += 1;
      setLastExecuted({
        id: item.id,
        label: item.label,
        pageTitle: currentPage.title,
        seq: execSeqRef.current,
      });
      onExecuteCommand?.(item, currentPage);
    },
    [currentPage, disabled, onExecuteCommand, pages, pushPage],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (disabled) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (rankedItems.length === 0) return;
        const nextIdx = (safeActiveIndex + 1) % rankedItems.length;
        setActiveIndex(nextIdx);
        optionRefs.current[nextIdx]?.scrollIntoView({ block: "nearest" });
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        if (rankedItems.length === 0) return;
        const nextIdx =
          (safeActiveIndex - 1 + rankedItems.length) % rankedItems.length;
        setActiveIndex(nextIdx);
        optionRefs.current[nextIdx]?.scrollIntoView({ block: "nearest" });
        return;
      }

      if (e.key === "Enter") {
        e.preventDefault();
        if (activeEntry) {
          executeItem(activeEntry.item);
        }
        return;
      }

      if (e.key === "Backspace" && query.length === 0 && pageStack.length > 1) {
        e.preventDefault();
        popToDepth(pageStack.length - 1);
        return;
      }

      if (e.key === "Escape") {
        if (query.length > 0) {
          e.preventDefault();
          setQuery("");
          setActiveIndex(0);
        } else if (pageStack.length > 1) {
          e.preventDefault();
          popToDepth(pageStack.length - 1);
        }
        return;
      }

      if (e.key === "Tab") {
        e.preventDefault();
        setPreviewOpen((prev) => !prev);
      }
    },
    [
      activeEntry,
      disabled,
      executeItem,
      pageStack.length,
      popToDepth,
      query.length,
      rankedItems.length,
      safeActiveIndex,
      setPreviewOpen,
      setQuery,
    ],
  );

  useEffect(() => {
    optionRefs.current = optionRefs.current.slice(0, rankedItems.length);
  }, [rankedItems.length]);

  const effectiveState =
    state !== "ready"
      ? state
      : Object.keys(pages).length === 0
        ? "empty"
        : "ready";

  if (effectiveState !== "ready") {
    return (
      <ProShell className={className}>
        <ProStateView
          kind={effectiveState}
          title={
            effectiveState === "loading"
              ? "Indexing command studio…"
              : effectiveState === "error"
                ? "Command index unavailable"
                : "No commands registered"
          }
          detail={
            effectiveState === "error"
              ? "Failed to hydrate nested workspace commands."
              : effectiveState === "empty"
                ? "Provide at least one command page to initialize the studio."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const listboxId = `${uid}-listbox`;
  const activeOptionId = activeEntry
    ? `${uid}-opt-${activeEntry.item.id}`
    : undefined;

  return (
    <ProShell
      className={`@container flex h-full max-w-full flex-col shadow-[0_20px_50px_-24px_rgba(0,0,0,0.45)] ${
        disabled ? "pointer-events-none opacity-60" : ""
      } ${className}`}
    >
      {/* Top Breadcrumb + Search Input Chrome */}
      <div className="shrink-0 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 pt-2.5 pb-2">
        {/* Animated Breadcrumb Trail + Preview Toggle */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <nav
            aria-label="Command palette breadcrumbs"
            className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
          >
            <AnimatePresence initial={false} mode="popLayout">
              {pageStack.map((pageId, depth) => {
                const pageMeta = pages[pageId];
                const isLast = depth === pageStack.length - 1;
                return (
                  <motion.div
                    key={`${pageId}-${depth}`}
                    layout
                    initial={reduced ? { opacity: 1 } : { opacity: 0, x: 8, scale: 0.92 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, x: -6, scale: 0.9 }}
                    transition={snappy}
                    className="flex shrink-0 items-center gap-1"
                  >
                    {depth > 0 && (
                      <ChevronRight
                        size={11}
                        className="text-[var(--muted-2)]"
                        aria-hidden="true"
                      />
                    )}
                    <button
                      type="button"
                      disabled={disabled || isLast}
                      onClick={() => popToDepth(depth + 1)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                        isLast
                          ? "border-[var(--border-hi)] bg-[var(--surface-3)] text-[var(--fg)]"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
                      }`}
                    >
                      {depth === 0 && (
                        <Command
                          size={10}
                          className="text-[var(--accent)]"
                          aria-hidden="true"
                        />
                      )}
                      <span>{pageMeta?.title ?? pageId}</span>
                    </button>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </nav>

          <button
            type="button"
            disabled={disabled}
            aria-pressed={previewOpen}
            aria-label="Toggle command preview inspector"
            onClick={() => setPreviewOpen((prev) => !prev)}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors ${
              previewOpen
                ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--fg)]"
            }`}
          >
            <Eye size={10} aria-hidden="true" />
            <span className="hidden @[340px]:inline">Inspector</span>
            <kbd className="rounded bg-[var(--surface-3)] px-1 font-mono text-[9px] text-[var(--fg-2)]">
              Tab
            </kbd>
          </button>
        </div>

        {/* Search Input Row */}
        <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 focus-within:border-[var(--border-hi)]">
          <Search
            size={14}
            className="shrink-0 text-[var(--muted)]"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls={listboxId}
            aria-activedescendant={activeOptionId}
            aria-label={`Search ${currentPage.title} commands`}
            disabled={disabled}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder={currentPage.placeholder}
            className="w-full min-w-0 bg-transparent text-[12.5px] text-[var(--fg)] placeholder:text-[var(--muted)] focus:outline-none"
          />
          {query.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              className="shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
            >
              Clear
            </button>
          ) : (
            pageStack.length > 1 && (
              <span className="hidden shrink-0 items-center gap-1 font-mono text-[9.5px] text-[var(--muted)] @[340px]:inline-flex">
                <kbd className="rounded border border-[var(--border)] bg-[var(--surface-2)] px-1 py-0.5 text-[9px]">
                  ⌫
                </kbd>
                Back
              </span>
            )
          )}
        </div>
      </div>

      {/* Main Split Body: Animated Nested Command List + Toggleable Preview Pane */}
      <div
        className={`grid min-h-0 flex-1 overflow-hidden ${
          previewOpen
            ? "grid-cols-1 @[500px]:grid-cols-[minmax(0,1fr)_224px]"
            : "grid-cols-1"
        }`}
      >
        {/* Left: Directional Sliding Page Command List */}
        <div className="relative min-h-[190px] overflow-y-auto p-2">
          <AnimatePresence
            mode="popLayout"
            initial={false}
            custom={navDirection}
          >
            <motion.div
              key={currentPage.id}
              custom={navDirection}
              initial={
                reduced
                  ? { opacity: 1 }
                  : { opacity: 0, x: navDirection * 24 }
              }
              animate={{ opacity: 1, x: 0 }}
              exit={
                reduced
                  ? { opacity: 0 }
                  : { opacity: 0, x: navDirection * -24 }
              }
              transition={spring}
              id={listboxId}
              role="listbox"
              aria-label={`${currentPage.title} commands`}
              className="flex flex-col gap-1"
            >
              {rankedItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-1.5 py-8 text-center">
                  <Search
                    size={16}
                    className="text-[var(--muted-2)]"
                    aria-hidden="true"
                  />
                  <p className="text-[12px] font-medium text-[var(--fg-2)]">
                    No commands match &ldquo;{query}&rdquo;
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setActiveIndex(0);
                      inputRef.current?.focus();
                    }}
                    className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-[10.5px] text-[var(--muted)] hover:text-[var(--fg)]"
                  >
                    Reset filter
                  </button>
                </div>
              ) : (
                rankedItems.map((entry, idx) => {
                  const { item, labelIndices, subtitleIndices } = entry;
                  const isActive = idx === safeActiveIndex;
                  const isNested = Boolean(item.childrenPageId);
                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      id={`${uid}-opt-${item.id}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onFocus={() => setActiveIndex(idx)}
                      onClick={() => executeItem(item)}
                      className="group relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors focus:outline-none"
                    >
                      {isActive && (
                        <motion.span
                          layoutId={`${uid}-active-row`}
                          transition={snappy}
                          className="absolute inset-0 rounded-xl border border-[var(--border-hi)] bg-[var(--surface-2)]"
                        />
                      )}

                      <span
                        className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                          item.tone === "accent"
                            ? "border-[var(--accent)]/35 bg-[var(--accent-soft)] text-[var(--accent)]"
                            : item.tone === "success"
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                              : item.tone === "warning"
                                ? "border-amber-500/30 bg-amber-500/10 text-amber-500"
                                : "border-[var(--border)] bg-[var(--surface-3)] text-[var(--fg-2)]"
                        }`}
                      >
                        {renderIcon(item.iconName, 14)}
                      </span>

                      <span className="relative z-10 min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-[12px] font-medium text-[var(--fg)]">
                            <HighlightedText
                              text={item.label}
                              indices={labelIndices}
                            />
                          </span>
                          {item.badge && (
                            <span className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-1.5 py-px font-mono text-[9px] text-[var(--muted)]">
                              {item.badge}
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-[10.5px] text-[var(--muted)]">
                          <HighlightedText
                            text={item.subtitle}
                            indices={subtitleIndices}
                          />
                        </span>
                      </span>

                      <span className="relative z-10 flex shrink-0 items-center gap-1">
                        {item.shortcut && (
                          <span className="hidden items-center gap-0.5 @[380px]:inline-flex">
                            {item.shortcut.map((keyLabel) => (
                              <kbd
                                key={keyLabel}
                                className="rounded border border-[var(--border)] bg-[var(--surface)] px-1 py-0.5 font-mono text-[9px] text-[var(--muted)]"
                              >
                                {keyLabel}
                              </kbd>
                            ))}
                          </span>
                        )}
                        {isNested && (
                          <ChevronRight
                            size={13}
                            className={`transition-transform ${
                              isActive
                                ? "translate-x-0.5 text-[var(--accent)]"
                                : "text-[var(--muted-2)]"
                            }`}
                            aria-hidden="true"
                          />
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Right: Crisp Toggleable Metadata Preview Pane */}
        <AnimatePresence initial={false}>
          {previewOpen && activeEntry && (
            <motion.aside
              key="preview-pane"
              initial={reduced ? { opacity: 1 } : { opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, x: 12 }}
              transition={spring}
              aria-label="Selected command metadata"
              className="flex flex-col justify-between gap-2.5 border-t border-[var(--border)] bg-[var(--surface-2)]/55 p-3 @[500px]:border-t-0 @[500px]:border-l"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-mono text-[9.5px] uppercase tracking-wider text-[var(--muted)]">
                    {activeEntry.item.category}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-medium ${
                      activeEntry.item.preview.impact === "Elevated"
                        ? "bg-amber-500/15 text-amber-500"
                        : activeEntry.item.preview.impact === "Instant"
                          ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "bg-emerald-500/15 text-emerald-500"
                    }`}
                  >
                    {activeEntry.item.preview.impact}
                  </span>
                </div>

                <div>
                  <p className="text-[12px] font-semibold text-[var(--fg)]">
                    {activeEntry.item.label}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--muted)]">
                    {activeEntry.item.preview.summary}
                  </p>
                </div>

                {activeEntry.item.preview.swatch && (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    {activeEntry.item.preview.swatch.map((hex) => (
                      <span
                        key={hex}
                        title={hex}
                        className="h-4 w-4 rounded-md border border-[var(--border-hi)]"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <span className="ml-1 font-mono text-[9.5px] text-[var(--muted)]">
                      Token Swatch
                    </span>
                  </div>
                )}

                <dl className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 font-mono text-[10px]">
                  <div>
                    <dt className="text-[9px] text-[var(--muted)]">Scope</dt>
                    <dd className="truncate font-medium text-[var(--fg-2)]">
                      {activeEntry.item.preview.scope}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[9px] text-[var(--muted)]">Latency</dt>
                    <dd className="font-medium text-[var(--fg-2)]">
                      {activeEntry.item.preview.latency}
                    </dd>
                  </div>
                  {activeEntry.item.preview.endpoint && (
                    <div className="col-span-2 border-t border-[var(--border)] pt-1.5">
                      <dt className="text-[9px] text-[var(--muted)]">Target</dt>
                      <dd className="truncate text-[var(--fg-2)]">
                        {activeEntry.item.preview.endpoint}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              <button
                type="button"
                onClick={() => executeItem(activeEntry.item)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent-fg)] transition hover:brightness-110"
              >
                <span>
                  {activeEntry.item.childrenPageId
                    ? "Open Sub-Page"
                    : "Run Command"}
                </span>
                {activeEntry.item.childrenPageId ? (
                  <ArrowRight size={12} aria-hidden="true" />
                ) : (
                  <CornerDownLeft size={12} aria-hidden="true" />
                )}
              </button>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Executed Action Feedback Strip & Keyboard Legend */}
      <div
        aria-live="polite"
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/80 px-3 py-1.5 text-[10.5px]"
      >
        <div className="flex min-w-0 items-center gap-2">
          <AnimatePresence mode="wait" initial={false}>
            {lastExecuted ? (
              <motion.div
                key={lastExecuted.seq}
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -5 }}
                transition={snappy}
                className="flex min-w-0 items-center gap-1.5"
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
                  <Check size={10} aria-hidden="true" />
                </span>
                <span className="truncate text-[var(--fg-2)]">
                  Ran{" "}
                  <strong className="font-semibold text-[var(--fg)]">
                    {lastExecuted.label}
                  </strong>
                </span>
                <span className="hidden rounded-full bg-[var(--surface-3)] px-1.5 py-px font-mono text-[9px] text-[var(--muted)] @[420px]:inline">
                  #{lastExecuted.seq} · {lastExecuted.pageTitle}
                </span>
              </motion.div>
            ) : (
              <motion.span
                key="idle-hint"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="truncate text-[var(--muted)]"
              >
                Select any workspace to push nested pages
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <div className="hidden items-center gap-2 font-mono text-[9.5px] text-[var(--muted)] @[380px]:flex">
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-[var(--border)] bg-[var(--surface)] px-1">
              ↑↓
            </kbd>
            Nav
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-[var(--border)] bg-[var(--surface)] px-1">
              ⏎
            </kbd>
            Open
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-[var(--border)] bg-[var(--surface)] px-1">
              Tab
            </kbd>
            Peek
          </span>
        </div>
      </div>
    </ProShell>
  );
}

export default ProNestedCommandStudio;
