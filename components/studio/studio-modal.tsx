"use client";

import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Code2,
  Copy,
  Crown,
  Eye,
  Keyboard,
  Lock,
  Monitor,
  Mouse,
  MousePointer2,
  MousePointerClick,
  MoveHorizontal,
  Play,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Terminal,
} from "lucide-react";
import { entries, type Entry } from "../catalog";
import { RareFlower } from "../ui/rare-flower";
import { playSound } from "../ui/ui-sound";

type StudioTab = "preview" | "docs" | "code" | "prompt";
type ViewportId = "desktop" | "tablet" | "mobile";
type PackageManager = "npm" | "pnpm" | "bun" | "yarn";

type StageSurface = {
  id: string;
  label: string;
  bg?: string;
  color?: string;
  dotGrid?: boolean;
  swatch: string;
  swatchSize?: string;
};

type SourceState = {
  slug: string;
  text: string;
  failed: boolean;
  locked: boolean;
};

type CodeTokenKind =
  | "comment"
  | "string"
  | "keyword"
  | "tag"
  | "number"
  | "plain";

type CodeToken = {
  kind: CodeTokenKind;
  value: string;
};

const GESTURE_ICONS: Record<Entry["gesture"], typeof MousePointerClick> = {
  Hover: MousePointer2,
  Press: MousePointerClick,
  Drag: MoveHorizontal,
  Type: Keyboard,
  Scroll: Mouse,
  Auto: Play,
};

const STUDIO_TABS: readonly {
  id: StudioTab;
  label: string;
  icon: typeof Eye;
}[] = [
  { id: "preview", label: "Preview", icon: Eye },
  { id: "docs", label: "Usage & Props", icon: BookOpen },
  { id: "code", label: "TSX Code", icon: Code2 },
  { id: "prompt", label: "AI Prompt", icon: Sparkles },
];

const VIEWPORTS: readonly {
  id: ViewportId;
  label: string;
  width: string | number;
  hint: string;
  icon: typeof Monitor;
}[] = [
  {
    id: "desktop",
    label: "Desktop",
    width: "100%",
    hint: "100%",
    icon: Monitor,
  },
  {
    id: "tablet",
    label: "Tablet",
    width: 540,
    hint: "540px",
    icon: Tablet,
  },
  {
    id: "mobile",
    label: "Mobile",
    width: 360,
    hint: "360px",
    icon: Smartphone,
  },
];

const STUDIO_SURFACES: readonly StageSurface[] = [
  {
    id: "default",
    label: "Default",
    swatch: "linear-gradient(135deg, #27272a 0%, #09090b 100%)",
  },
  {
    id: "void",
    label: "Void (#050507)",
    bg: "#050507",
    color: "#ffffff",
    swatch: "#050507",
  },
  {
    id: "charcoal",
    label: "Charcoal (#16161a)",
    bg: "#16161a",
    color: "#ffffff",
    swatch: "#16161a",
  },
  {
    id: "dot-grid",
    label: "Dot Grid",
    bg: "#0c0c0f",
    color: "#ffffff",
    dotGrid: true,
    swatch: "radial-gradient(rgba(255, 255, 255, 0.5) 1px, #0c0c0f 1px)",
    swatchSize: "5px 5px",
  },
  {
    id: "ember",
    label: "Ember (#1c120d)",
    bg: "#1c120d",
    color: "#ffffff",
    swatch: "#1c120d",
  },
  {
    id: "light",
    label: "Light (#f4f4f6)",
    bg: "#f4f4f6",
    color: "#0a0a0b",
    swatch: "#f4f4f6",
  },
];

const ZOOM_LEVELS = [0.85, 1, 1.15] as const;

const PACKAGE_MANAGERS: readonly PackageManager[] = [
  "npm",
  "pnpm",
  "bun",
  "yarn",
];

const TS_KEYWORDS = new Set([
  "import",
  "export",
  "default",
  "from",
  "function",
  "return",
  "const",
  "let",
  "var",
  "type",
  "interface",
  "if",
  "else",
  "for",
  "while",
  "switch",
  "case",
  "break",
  "continue",
  "new",
  "typeof",
  "keyof",
  "as",
  "extends",
  "true",
  "false",
  "null",
  "undefined",
  "async",
  "await",
  "try",
  "catch",
  "throw",
  "readonly",
  "in",
  "of",
]);

const TOKEN_CLASSES: Record<CodeTokenKind, string> = {
  comment: "text-zinc-500 italic",
  string: "text-emerald-400",
  keyword: "text-orange-400",
  tag: "text-sky-400",
  number: "text-amber-300",
  plain: "text-zinc-200",
};

function isIdentStart(ch: string): boolean {
  return /[A-Za-z_$]/.test(ch);
}

function isIdentPart(ch: string): boolean {
  return /[A-Za-z0-9_$-]/.test(ch);
}

function isWordPart(ch: string): boolean {
  return /[A-Za-z0-9_$]/.test(ch);
}

function tokenizeTsxLines(code: string): CodeToken[][] {
  if (!code) return [];
  const rawTokens: CodeToken[] = [];
  let i = 0;
  const len = code.length;

  const push = (kind: CodeTokenKind, value: string) => {
    if (!value) return;
    const prev = rawTokens[rawTokens.length - 1];
    if (prev && prev.kind === kind) {
      prev.value += value;
    } else {
      rawTokens.push({ kind, value });
    }
  };

  while (i < len) {
    const ch = code[i];
    const next = code[i + 1] ?? "";

    // Single-line comment
    if (ch === "/" && next === "/") {
      const start = i;
      i += 2;
      while (i < len && code[i] !== "\n") i++;
      push("comment", code.slice(start, i));
      continue;
    }

    // Block comment
    if (ch === "/" && next === "*") {
      const start = i;
      i += 2;
      while (i < len && !(code[i] === "*" && code[i + 1] === "/")) i++;
      if (i < len) i += 2;
      push("comment", code.slice(start, i));
      continue;
    }

    // String / template literal
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      const start = i;
      i++;
      while (i < len) {
        if (code[i] === "\\") {
          i += 2;
          continue;
        }
        if (code[i] === quote) {
          i++;
          break;
        }
        i++;
      }
      push("string", code.slice(start, i));
      continue;
    }

    // JSX tag name (<Component or </div)
    if (
      ch === "<" &&
      (isIdentStart(next) || (next === "/" && isIdentStart(code[i + 2] ?? "")))
    ) {
      const prefixLen = next === "/" ? 2 : 1;
      push("plain", code.slice(i, i + prefixLen));
      i += prefixLen;
      const start = i;
      while (i < len && (isIdentPart(code[i]) || code[i] === ".")) i++;
      push("tag", code.slice(start, i));
      continue;
    }

    // Number literal
    if (/[0-9]/.test(ch) && (i === 0 || !isWordPart(code[i - 1]))) {
      const start = i;
      i++;
      while (i < len && /[0-9._]/.test(code[i])) i++;
      push("number", code.slice(start, i));
      continue;
    }

    // Identifiers and keywords
    if (isIdentStart(ch)) {
      const start = i;
      i++;
      while (i < len && isWordPart(code[i])) i++;
      const word = code.slice(start, i);
      push(TS_KEYWORDS.has(word) ? "keyword" : "plain", word);
      continue;
    }

    push("plain", ch);
    i++;
  }

  const lines: CodeToken[][] = [[]];
  for (const token of rawTokens) {
    const parts = token.value.split("\n");
    for (let p = 0; p < parts.length; p++) {
      if (p > 0) lines.push([]);
      if (parts[p]) {
        lines[lines.length - 1].push({ kind: token.kind, value: parts[p] });
      }
    }
  }
  return lines;
}

function detectPackages(source: string): string[] {
  const found = new Set<string>();
  const importPattern = /from\s+["']([^"']+)["']/g;
  let match: RegExpExecArray | null = importPattern.exec(source);
  while (match !== null) {
    const specifier = match[1];
    if (
      !specifier.startsWith(".") &&
      !specifier.startsWith("/") &&
      !specifier.startsWith("@/")
    ) {
      const pkg = specifier.startsWith("@")
        ? specifier.split("/").slice(0, 2).join("/")
        : specifier.split("/")[0];
      if (pkg !== "react" && pkg !== "react-dom" && pkg !== "next") {
        found.add(pkg);
      }
    }
    match = importPattern.exec(source);
  }
  return Array.from(found);
}

function formatInstallCommand(pm: PackageManager, packages: string[]): string {
  const list = packages.join(" ");
  if (pm === "npm") return `npm install ${list}`;
  if (pm === "pnpm") return `pnpm add ${list}`;
  if (pm === "bun") return `bun add ${list}`;
  return `yarn add ${list}`;
}

function slugToPascalCase(slug: string): string {
  const clean = slug
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join("");
  return /^[0-9]/.test(clean) ? `Component${clean}` : clean || "Component";
}

function buildAiPrompt(
  entry: Entry,
  source: string,
  detectedPackages: string[],
  pm: PackageManager,
): string {
  const componentName = slugToPascalCase(entry.slug);
  const installStep =
    detectedPackages.length > 0
      ? `1. Install required packages:\n\`\`\`bash\n${formatInstallCommand(pm, detectedPackages)}\n\`\`\``
      : `1. Dependencies: Zero extra npm packages required — uses only React and Tailwind CSS 4.`;

  return [
    `Integrate the "${entry.name}" interactive component into my React / Next.js + Tailwind CSS 4 app.`,
    "",
    "## Component Details",
    `- Name: ${entry.name} (\`${componentName}\`)`,
    `- Collection: ${entry.group || "Originals"} · ${entry.category}`,
    `- Interaction: ${entry.gesture}`,
    `- Summary: ${entry.description}`,
    `- Target file: \`components/library/${entry.slug}.tsx\``,
    "",
    "## Integration Instructions",
    installStep,
    `2. Create \`components/library/${entry.slug}.tsx\` with the exact TSX code below (preserve the \`"use client"\` directive for Next.js App Router).`,
    `3. Render \`<${componentName} />\` in my page or component and adapt tokens, labels, or callbacks to match my design system while keeping motion physics and accessibility intact.`,
    "",
    `## Source Code (\`components/library/${entry.slug}.tsx\`)`,
    "```tsx",
    source.trimEnd(),
    "```",
  ].join("\n");
}

function getRelatedEntries(entry: Entry): Entry[] {
  const groupName = entry.group || "Originals";
  const sameGroup = entries.filter(
    (item) => (item.group || "Originals") === groupName,
  );
  const currentIdx = sameGroup.findIndex((item) => item.slug === entry.slug);
  if (sameGroup.length <= 1) return [];

  const siblings: Entry[] = [];
  const start = currentIdx >= 0 ? currentIdx + 1 : 0;
  for (let offset = 0; offset < sameGroup.length && siblings.length < 4; offset++) {
    const candidate = sameGroup[(start + offset) % sameGroup.length];
    if (candidate.slug !== entry.slug) {
      siblings.push(candidate);
    }
  }
  return siblings;
}

export function StudioModal({
  entry,
  initialCode,
  onSelectEntry,
}: {
  entry: Entry;
  initialCode: boolean;
  onSelectEntry: (next: Entry) => void;
}) {
  const [sourceState, setSourceState] = useState<SourceState | null>(null);
  const [tab, setTab] = useState<StudioTab>(initialCode ? "code" : "preview");
  const [viewportId, setViewportId] = useState<ViewportId>("desktop");
  const [surfaceIdx, setSurfaceIdx] = useState(0);
  const [zoom, setZoom] = useState<(typeof ZOOM_LEVELS)[number]>(1);
  const [replayKey, setReplayKey] = useState(0);
  const [pm, setPm] = useState<PackageManager>("npm");
  const [copiedKey, setCopiedKey] = useState<
    "tsx" | "selected" | "prompt" | "install" | "usage" | null
  >(null);
  const [fetchNonce, setFetchNonce] = useState(0);
  const [unlocking, setUnlocking] = useState(false);
  const [licenseInput, setLicenseInput] = useState("");
  const [unlockError, setUnlockError] = useState("");

  const preRef = useRef<HTMLPreElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPremium = entry.tier === "premium";

  useEffect(() => {
    const controller = new AbortController();
    const url = isPremium
      ? "/api/premium/source/" + entry.slug
      : "/source/" + entry.slug;
    fetch(url, { signal: controller.signal, credentials: "same-origin" })
      .then(async (res) => {
        if (res.status === 402 || res.status === 403) {
          if (!controller.signal.aborted) {
            setSourceState({
              slug: entry.slug,
              text: "",
              failed: false,
              locked: true,
            });
          }
          return;
        }
        if (!res.ok) throw new Error("Failed to fetch component source");
        const text = await res.text();
        if (!controller.signal.aborted) {
          setSourceState({
            slug: entry.slug,
            text,
            failed: false,
            locked: false,
          });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSourceState({
            slug: entry.slug,
            text: "",
            failed: true,
            locked: false,
          });
        }
      });

    return () => controller.abort();
  }, [entry.slug, isPremium, fetchNonce]);

  async function handleUnlockPro(mode: "demo" | "key") {
    setUnlocking(true);
    setUnlockError("");
    try {
      const res = await fetch("/api/premium/entitlement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(
          mode === "key"
            ? { licenseKey: licenseInput.trim() }
            : { action: "activate-pro" },
        ),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          message?: string;
        };
        setUnlockError(data.message || "Could not verify license.");
        playSound("clack");
        return;
      }
      playSound("confirm");
      setFetchNonce((n) => n + 1);
    } catch {
      setUnlockError("Network error while verifying entitlement.");
      playSound("clack");
    } finally {
      setUnlocking(false);
    }
  }

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const isCurrentSource = sourceState?.slug === entry.slug;
  const source = isCurrentSource ? sourceState.text : "";
  const failed = isCurrentSource ? sourceState.failed : false;
  const locked = isCurrentSource ? sourceState.locked : false;
  const loading = !isCurrentSource;

  const detectedPackages = useMemo(() => detectPackages(source), [source]);
  const installPackages =
    detectedPackages.length > 0
      ? detectedPackages
      : ["motion", "lucide-react"];
  const installCommand = formatInstallCommand(pm, installPackages);

  const codeLines = useMemo(() => tokenizeTsxLines(source), [source]);
  const lineCount = codeLines.length;

  const aiPrompt = useMemo(
    () => (source ? buildAiPrompt(entry, source, detectedPackages, pm) : ""),
    [entry, source, detectedPackages, pm],
  );
  const aiPromptLines = useMemo(
    () => (aiPrompt ? aiPrompt.split("\n").length : 0),
    [aiPrompt],
  );

  const related = useMemo(() => getRelatedEntries(entry), [entry]);

  const activeViewport =
    VIEWPORTS.find((v) => v.id === viewportId) ?? VIEWPORTS[0];
  const surface = STUDIO_SURFACES[surfaceIdx] ?? STUDIO_SURFACES[0];
  const GestureIcon = GESTURE_ICONS[entry.gesture];

  function scheduleClearCopied() {
    if (copyTimerRef.current !== null) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => {
      setCopiedKey(null);
      copyTimerRef.current = null;
    }, 2200);
  }

  async function copyTsx() {
    if (!source) return;
    try {
      await navigator.clipboard.writeText(source);
      setCopiedKey("tsx");
      playSound("confirm");
    } catch {
      if (preRef.current) {
        const range = document.createRange();
        range.selectNodeContents(preRef.current);
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);
      }
      setCopiedKey("selected");
    }
    scheduleClearCopied();
  }

  async function copyPrompt() {
    if (!aiPrompt) return;
    try {
      await navigator.clipboard.writeText(aiPrompt);
      setCopiedKey("prompt");
      playSound("confirm");
      scheduleClearCopied();
    } catch {
      playSound("clack");
    }
  }

  async function copyInstall() {
    try {
      await navigator.clipboard.writeText(installCommand);
      setCopiedKey("install");
      playSound("confirm");
      scheduleClearCopied();
    } catch {
      playSound("clack");
    }
  }

  const stageStyle: CSSProperties | undefined = surface.bg
    ? ({
        backgroundColor: surface.bg,
        color: surface.color,
        ...(surface.dotGrid
          ? { "--dot-color": "rgba(255, 255, 255, 0.14)" }
          : {}),
      } as CSSProperties)
    : undefined;

  return (
    <div className="p-5 sm:p-8">
      {/* Header */}
      <div className="pr-10">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11.5px] text-[var(--muted)]">
          <RareFlower className="h-3.5 w-3.5 text-[var(--accent)]" />
          {entry.number !== undefined && entry.number <= 250 && (
            <span className="text-[var(--accent)]">[{entry.number}]</span>
          )}
          <span>{entry.group || "Originals"}</span>
          <span className="text-[var(--muted-2)]">·</span>
          <span>{entry.category}</span>
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[10.5px] text-[var(--fg-2)]">
            <GestureIcon size={10} className="text-[var(--accent)]" />
            {entry.gesture}
          </span>
          {isPremium && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)]">
              <Sparkles size={10} />
              UNIQUE
            </span>
          )}
        </div>

        <h2
          id="modal-title"
          className="mt-2 text-2xl font-semibold tracking-[-0.035em] text-[var(--fg)] sm:text-3xl"
        >
          {entry.name}
        </h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--muted)]">
          {entry.description}
        </p>
      </div>

      {/* 3-Tab Top Pill Bar + Right Actions */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5">
        <div
          role="tablist"
          aria-label="Studio views"
          className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] p-1"
        >
          {STUDIO_TABS.map((item) => {
            const active = tab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (tab !== item.id) {
                    setTab(item.id);
                    playSound("tick");
                  }
                }}
                className={`relative z-10 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                  active
                    ? "text-white"
                    : "text-[var(--muted)] hover:text-[var(--fg)]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="studio-tab"
                    transition={{ type: "spring", stiffness: 440, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-full bg-[var(--accent)] shadow-[0_0_18px_var(--accent-soft)]"
                  />
                )}
                <Icon size={13} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (tab !== "preview") setTab("preview");
              setReplayKey((k) => k + 1);
              playSound("tick");
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 text-[12px] font-medium text-[var(--muted)] transition-colors hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
          >
            <RotateCcw size={12} />
            <span>Replay</span>
          </button>

          <button
            type="button"
            disabled={!source}
            aria-live="polite"
            onClick={copyTsx}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--fg)] px-3.5 text-[12px] font-semibold text-[var(--canvas)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {copiedKey === "tsx" || copiedKey === "selected" ? (
              <Check size={13} />
            ) : (
              <Copy size={13} />
            )}
            <span>
              {copiedKey === "tsx"
                ? "Copied"
                : copiedKey === "selected"
                  ? "Selected"
                  : "Copy TSX"}
            </span>
          </button>
        </div>
      </div>

      {/* Tab 1: Preview Stage + Responsive Viewport & Bottom Control Dock */}
      <div hidden={tab !== "preview"} className="studio-stage relative mt-4">
        <div className="relative flex w-full justify-center overflow-hidden rounded-[26px] border border-[var(--border)] bg-[var(--canvas)]/65 p-2 sm:p-3">
          {/* Responsive Viewport Width Badge */}
          {(viewportId !== "desktop" || zoom !== 1) && (
            <div className="pointer-events-none absolute right-4 top-4 z-20 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hi)] bg-[var(--surface)]/85 px-2.5 py-0.5 font-mono text-[10.5px] text-[var(--fg-2)] backdrop-blur-md">
              <span>{activeViewport.hint}</span>
              {zoom !== 1 && (
                <>
                  <span className="text-[var(--muted-2)]">·</span>
                  <span className="text-[var(--accent)]">{zoom}×</span>
                </>
              )}
            </div>
          )}

          <motion.div
            initial={false}
            animate={{ width: activeViewport.width }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="mx-auto w-full max-w-full"
          >
            <div key={`${entry.slug}-${replayKey}`}>
              <div
                data-preview={entry.slug}
                className={
                  "demo " +
                  entry.tone +
                  (entry.number ? " example" : "") +
                  (surface.dotGrid ? " dot-grid-bg" : "")
                }
                style={stageStyle}
              >
                <div
                  className="flex h-full w-full items-center justify-center transition-transform duration-200"
                  style={
                    zoom !== 1 ? { transform: `scale(${zoom})` } : undefined
                  }
                >
                  <Suspense
                    fallback={
                      <span className="font-mono text-xs text-[var(--muted)]">
                        Loading…
                      </span>
                    }
                  >
                    <entry.Preview />
                  </Suspense>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Bottom Bencho / RareUI Control Dock */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5">
          {/* Stage Surface Swatches */}
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--muted)]">
              Stage
            </span>
            <div
              role="group"
              aria-label="Stage background"
              className="flex items-center gap-1.5"
            >
              {STUDIO_SURFACES.map((item, idx) => {
                const active = surfaceIdx === idx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    aria-label={`Stage background: ${item.label}`}
                    aria-pressed={active}
                    onClick={() => {
                      setSurfaceIdx(idx);
                      playSound("tick");
                    }}
                    className={`h-4.5 w-4.5 rounded-full border border-white/25 transition-transform ${
                      active
                        ? "scale-110 ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface-2)]"
                        : "opacity-75 hover:opacity-100"
                    }`}
                    style={{
                      background: item.swatch,
                      backgroundSize: item.swatchSize,
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Responsive Viewport Switcher */}
          <div
            role="group"
            aria-label="Viewport width"
            className="inline-flex items-center gap-0.5 rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
          >
            {VIEWPORTS.map((vp) => {
              const active = viewportId === vp.id;
              const Icon = vp.icon;
              return (
                <button
                  key={vp.id}
                  type="button"
                  aria-pressed={active}
                  title={`${vp.label} (${vp.hint})`}
                  onClick={() => {
                    setViewportId(vp.id);
                    playSound("tick");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                    active
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  <Icon size={12} />
                  <span className="hidden sm:inline">{vp.label}</span>
                </button>
              );
            })}
          </div>

          {/* Zoom Scale Switcher */}
          <div className="flex items-center gap-1">
            <span className="mr-1 font-mono text-[10.5px] uppercase tracking-wider text-[var(--muted)]">
              Scale
            </span>
            {ZOOM_LEVELS.map((level) => {
              const active = zoom === level;
              return (
                <button
                  key={level}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setZoom(level);
                    playSound("tick");
                  }}
                  className={`rounded-lg px-2 py-0.5 font-mono text-[11px] transition-colors ${
                    active
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  {level}×
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tab 2: Usage Snippet & Props Table */}
      {tab === "docs" && (
        <div className="mt-4 space-y-4">
          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[#09090b] text-zinc-100">
            <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.02] px-4 py-2 font-mono text-[11.5px] text-zinc-400">
              <span>Usage Example</span>
              <button
                type="button"
                onClick={async () => {
                  const snippet =
                    entry.usage ||
                    `import Component from "@/components/${isPremium ? "premium" : "library"}/${entry.slug}";\n\nexport default function Demo() {\n  return <Component />;\n}`;
                  try {
                    await navigator.clipboard.writeText(snippet);
                    setCopiedKey("usage");
                    playSound("confirm");
                    scheduleClearCopied();
                  } catch {
                    playSound("clack");
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-2.5 py-0.5 text-[11px] text-zinc-200 hover:border-[var(--accent)]"
              >
                {copiedKey === "usage" ? (
                  <Check size={11} className="text-emerald-400" />
                ) : (
                  <Copy size={11} />
                )}
                <span>{copiedKey === "usage" ? "Copied" : "Copy usage"}</span>
              </button>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed text-zinc-200">
              <code>
                {entry.usage ||
                  `import Component from "@/components/${isPremium ? "premium" : "library"}/${entry.slug}";\n\nexport default function Demo() {\n  return <Component />;\n}`}
              </code>
            </pre>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2.5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--muted)]">
                Props API
              </span>
              <span className="font-mono text-[10.5px] text-[var(--muted-2)]">
                {entry.propsTable?.length ?? 0} documented props
              </span>
            </div>
            {entry.propsTable && entry.propsTable.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="border-b border-[var(--border)] bg-[var(--surface)] font-mono text-[10.5px] uppercase text-[var(--muted)]">
                    <tr>
                      <th className="px-4 py-2">Prop</th>
                      <th className="px-4 py-2">Type</th>
                      <th className="px-4 py-2">Default</th>
                      <th className="px-4 py-2">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {entry.propsTable.map((prop) => (
                      <tr key={prop.name}>
                        <td className="px-4 py-2.5 font-mono text-[12px] font-medium text-[var(--accent)]">
                          {prop.name}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11.5px] text-[var(--fg-2)]">
                          {prop.type}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11.5px] text-[var(--muted)]">
                          {prop.default ?? "—"}
                        </td>
                        <td className="px-4 py-2.5 text-[var(--muted)]">
                          {prop.description}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-4 text-[12.5px] text-[var(--muted)]">
                Standalone interactive component with built-in defaults. Inspect
                the TSX source for full customization options.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Paywall Gate for Locked Premium Source / AI Prompt */}
      {(tab === "code" || tab === "prompt") && locked && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--accent)]/35 bg-[var(--surface-2)] p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]">
            <Lock size={20} />
          </div>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3 py-0.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[var(--accent)]">
            <Crown size={11} />
            Nudge Pro Exclusive Source
          </div>
          <h3 className="mt-2.5 text-xl font-semibold tracking-tight text-[var(--fg)]">
            Unlock all 50 Premium Components
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-[var(--muted)]">
            Live previews, usage snippets, and props are free to explore. Raw
            TypeScript source and AI prompts for{" "}
            <span className="font-medium text-[var(--fg)]">{entry.name}</span>{" "}
            are server-gated and delivered only with an active Nudge Pro
            entitlement.
          </p>

          <div className="mx-auto mt-5 flex max-w-md flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={licenseInput}
              onChange={(e) => setLicenseInput(e.target.value)}
              placeholder="NUDGE-PRO-XXXX"
              aria-label="Nudge Pro license key"
              className="h-10 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-[12.5px] text-[var(--fg)] placeholder:text-[var(--muted-2)] focus:outline-none"
            />
            <button
              type="button"
              disabled={unlocking || !licenseInput.trim()}
              onClick={() => handleUnlockPro("key")}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-[12.5px] font-semibold text-[var(--fg)] transition hover:border-[var(--border-hi)] disabled:opacity-45"
            >
              Verify Key
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={unlocking}
              onClick={() => handleUnlockPro("demo")}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-[13px] font-semibold text-[var(--accent-fg,#fff)] shadow-[0_8px_28px_-6px_var(--accent-glow)] transition hover:opacity-95 disabled:opacity-50"
            >
              <ShieldCheck size={15} />
              {unlocking
                ? "Verifying Server Entitlement…"
                : "Activate Nudge Pro Session"}
            </button>
          </div>

          {unlockError && (
            <p className="mt-2.5 text-[12px] text-red-400">{unlockError}</p>
          )}
        </div>
      )}

      {/* Tab 3: TSX Code View */}
      {tab === "code" && !locked && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--border)] bg-[#09090b] text-zinc-100">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.02] px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2 font-mono text-[12px] text-zinc-300">
              <Code2 size={13} className="shrink-0 text-[var(--accent)]" />
              <span className="truncate">
                components/{isPremium ? "premium" : "library"}/{entry.slug}.tsx
              </span>
            </div>

            <div className="flex items-center gap-2">
              {lineCount > 0 && (
                <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10.5px] text-zinc-400">
                  {lineCount} lines
                </span>
              )}
              <button
                type="button"
                disabled={!source}
                onClick={copyTsx}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/6 px-2.5 py-1 font-mono text-[11px] text-zinc-200 transition-colors hover:border-[var(--accent)] hover:text-white disabled:opacity-40"
              >
                {copiedKey === "tsx" || copiedKey === "selected" ? (
                  <Check size={12} className="text-emerald-400" />
                ) : (
                  <Copy size={12} />
                )}
                <span>{copiedKey === "tsx" ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>

          <pre
            ref={preRef}
            tabIndex={0}
            className="max-h-[44dvh] overflow-auto p-4 font-mono text-[12.5px] leading-relaxed"
          >
            {source ? (
              <code>
                {codeLines.map((tokens, idx) => (
                  <span key={idx} className="block">
                    <span
                      aria-hidden="true"
                      className="mr-4 inline-block w-7 select-none text-right text-[11px] text-zinc-600"
                    >
                      {idx + 1}
                    </span>
                    {tokens.length > 0 ? (
                      tokens.map((tok, tIdx) => (
                        <span key={tIdx} className={TOKEN_CLASSES[tok.kind]}>
                          {tok.value}
                        </span>
                      ))
                    ) : (
                      <span> </span>
                    )}
                  </span>
                ))}
              </code>
            ) : (
              <code className="text-zinc-400">
                {failed
                  ? "Source unavailable. Try reopening this component."
                  : loading
                    ? "Loading source…"
                    : ""}
              </code>
            )}
          </pre>
        </div>
      )}

      {/* Tab 4: AI Prompt Tab */}
      {tab === "prompt" && !locked && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--accent)]">
                <Sparkles size={12} />
                <span>Ready for vibe-coding & AI agents</span>
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--muted)]">
                Paste into Cursor, Claude, ChatGPT, or Antigravity to wire{" "}
                <span className="font-medium text-[var(--fg)]">
                  {entry.name}
                </span>{" "}
                into any React / Next.js + Tailwind CSS 4 codebase.
              </p>
            </div>

            <button
              type="button"
              disabled={!aiPrompt}
              aria-live="polite"
              onClick={copyPrompt}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-[12.5px] font-semibold text-white shadow-[0_8px_24px_-6px_var(--accent-soft)] transition-opacity hover:opacity-92 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {copiedKey === "prompt" ? (
                <Check size={14} />
              ) : (
                <Sparkles size={14} />
              )}
              <span>
                {copiedKey === "prompt"
                  ? "AI Prompt Copied"
                  : "Copy AI Prompt"}
              </span>
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[#09090b] text-zinc-200">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.02] px-4 py-2 font-mono text-[11.5px] text-zinc-400">
              <span>prompt · {entry.slug}.md</span>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10.5px] text-zinc-300">
                  {detectedPackages.length > 0
                    ? detectedPackages.join(" + ")
                    : "zero-dep"}
                </span>
                {aiPromptLines > 0 && (
                  <span className="text-[10.5px] text-zinc-500">
                    {aiPromptLines} lines
                  </span>
                )}
              </div>
            </div>

            <pre
              tabIndex={0}
              className="max-h-[34dvh] overflow-auto whitespace-pre-wrap p-4 font-mono text-[12px] leading-relaxed text-zinc-300"
            >
              {aiPrompt ||
                (failed
                  ? "Source unavailable — cannot build AI prompt right now."
                  : "Generating AI integration prompt…")}
            </pre>
          </div>
        </div>
      )}

      {/* Package Manager Switcher Footer */}
      <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Package manager"
            className="inline-flex items-center gap-0.5 rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
          >
            {PACKAGE_MANAGERS.map((manager) => {
              const active = pm === manager;
              return (
                <button
                  key={manager}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setPm(manager);
                    playSound("tick");
                  }}
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                    active
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  {manager}
                </button>
              );
            })}
          </div>

          <span className="font-mono text-[11px] text-[var(--muted)]">
            {detectedPackages.length > 0
              ? "Required packages · React + Tailwind CSS 4"
              : "Zero extra deps · Optional studio kit"}
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--canvas)] px-3 py-2">
          <div className="flex min-w-0 items-center gap-2 font-mono text-[12px] text-[var(--fg-2)]">
            <Terminal size={13} className="shrink-0 text-[var(--accent)]" />
            <code className="truncate">{installCommand}</code>
          </div>
          <button
            type="button"
            aria-label="Copy install command"
            onClick={copyInstall}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 font-mono text-[11px] text-[var(--fg-2)] transition-colors hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
          >
            {copiedKey === "install" ? (
              <Check size={12} className="text-[var(--accent)]" />
            ) : (
              <Copy size={12} />
            )}
            <span>{copiedKey === "install" ? "Copied" : "Copy"}</span>
          </button>
        </div>
      </div>

      {/* Related Components Strip */}
      {related.length > 0 && (
        <div className="mt-4 border-t border-[var(--border)] pt-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--muted)]">
              More in {entry.group || "Originals"}
            </span>
            <span className="font-mono text-[10.5px] text-[var(--muted-2)]">
              Click to inspect
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {related.map((sibling) => (
              <button
                key={sibling.slug}
                type="button"
                onClick={() => {
                  playSound("pop");
                  onSelectEntry(sibling);
                }}
                className="group inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-[12px] font-medium text-[var(--fg-2)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--fg)]"
              >
                <span className="truncate max-w-[170px]">{sibling.name}</span>
                <ArrowUpRight
                  size={12}
                  className="shrink-0 text-[var(--accent)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
