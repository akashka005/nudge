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
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  WifiOff,
  X,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export interface AsyncComboboxOption {
  id: string;
  label: string;
  group: string;
  badge?: string;
  description?: string;
  created?: boolean;
}

export interface ProAsyncComboboxProps {
  value?: string[];
  defaultValue?: string[];
  onChange?: (ids: string[], selectedOptions: AsyncComboboxOption[]) => void;
  options?: AsyncComboboxOption[];
  queryFn?: (query: string) => Promise<AsyncComboboxOption[]>;
  allowCreate?: boolean;
  onCreateOption?: (label: string) => AsyncComboboxOption | void;
  placeholder?: string;
  maxSelected?: number;
  defaultOpen?: boolean;
  title?: string;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const DEFAULT_OPTIONS: readonly AsyncComboboxOption[] = [
  {
    id: "ds-tokens",
    label: "Design Tokens v4",
    group: "Design Systems",
    badge: "OKLCH",
    description: "Semantic dark/light CSS variables & contrast ramps",
  },
  {
    id: "ds-springs",
    label: "Interruptible Springs",
    group: "Design Systems",
    badge: "60fps",
    description: "Physics-based motion curves with reduced-motion fallback",
  },
  {
    id: "ds-grid",
    label: "Container Grid Kit",
    group: "Design Systems",
    badge: "@cq",
    description: "Adaptive fluid layouts scaling 360px to 1920px",
  },
  {
    id: "ai-stream",
    label: "Streaming Tool UI",
    group: "AI Primitives",
    badge: "SSE",
    description: "Structured token streaming with partial JSON hydration",
  },
  {
    id: "ai-cite",
    label: "Semantic Citation Lens",
    group: "AI Primitives",
    badge: "RAG",
    description: "Inline provenance spans linked to grounded source chunks",
  },
  {
    id: "ai-eval",
    label: "Eval Rubric Matrix",
    group: "AI Primitives",
    badge: "Diff",
    description: "Side-by-side prompt regression scoring and latency telemetry",
  },
  {
    id: "inf-rate",
    label: "Edge Rate Limiter",
    group: "Infrastructure",
    badge: "Redis",
    description: "Sliding-window token bucket enforced at regional PoPs",
  },
  {
    id: "inf-blobs",
    label: "Resumable Blob Store",
    group: "Infrastructure",
    badge: "S3",
    description: "Multipart chunked upload gateway with SHA-256 verification",
  },
  {
    id: "inf-trace",
    label: "OpenTelemetry Collector",
    group: "Infrastructure",
    badge: "OTel",
    description: "Distributed span ingestion with tail-based sampling",
  },
];

const GROUP_ORDER = [
  "Design Systems",
  "AI Primitives",
  "Infrastructure",
  "Custom",
] as const;

type FlatRow =
  | { kind: "option"; option: AsyncComboboxOption }
  | { kind: "create"; label: string };

function filterCatalog(
  catalog: readonly AsyncComboboxOption[],
  query: string,
): AsyncComboboxOption[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...catalog];
  return catalog.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      item.group.toLowerCase().includes(q) ||
      (item.badge?.toLowerCase().includes(q) ?? false) ||
      (item.description?.toLowerCase().includes(q) ?? false),
  );
}

export function ProAsyncCombobox({
  value,
  defaultValue = ["ds-tokens", "ai-stream"],
  onChange,
  options,
  queryFn,
  allowCreate = true,
  onCreateOption,
  placeholder = "Search or create modules…",
  maxSelected = 8,
  defaultOpen = true,
  title = "Async Module Combobox",
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProAsyncComboboxProps) {
  const uid = useId();
  const { snappy, reduced } = useProMotion();

  const [createdOptions, setCreatedOptions] = useState<AsyncComboboxOption[]>(
    [],
  );

  const catalog = useMemo<AsyncComboboxOption[]>(() => {
    const base = options ?? DEFAULT_OPTIONS;
    return [...base, ...createdOptions];
  }, [options, createdOptions]);

  const catalogRef = useRef(catalog);
  useEffect(() => {
    catalogRef.current = catalog;
  }, [catalog]);

  const [selectedIds, setSelectedIds] = useControllable<string[]>(
    value,
    defaultValue,
    useCallback(
      (nextIds: string[]) => {
        if (!onChange) return;
        const map = new Map(catalogRef.current.map((o) => [o.id, o]));
        const resolved = nextIds
          .map((id) => map.get(id))
          .filter((item): item is AsyncComboboxOption => item !== undefined);
        onChange(nextIds, resolved);
      },
      [onChange],
    ),
  );

  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [isLoading, setIsLoading] = useState(false);
  const [simulateError, setSimulateError] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [results, setResults] = useState<AsyncComboboxOption[]>(() => [
    ...(options ?? DEFAULT_OPTIONS),
  ]);
  const [lastLatencyMs, setLastLatencyMs] = useState(220);
  const [activeIndex, setActiveIndex] = useState(0);
  const [announcement, setAnnouncement] = useState("");

  const inputRef = useRef<HTMLInputElement | null>(null);
  const optionRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestSeqRef = useRef(0);
  const createCounterRef = useRef(1);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const runAsyncQuery = useCallback(
    (
      nextQuery: string,
      shouldFail: boolean,
      catalogSnapshot?: AsyncComboboxOption[],
    ) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      const seq = requestSeqRef.current + 1;
      requestSeqRef.current = seq;
      setIsLoading(true);
      setQueryError(null);

      debounceTimerRef.current = setTimeout(() => {
        if (requestSeqRef.current !== seq) return;

        if (shouldFail) {
          setIsLoading(false);
          setQueryError(
            "503 Upstream catalog timeout — unable to fetch remote options.",
          );
          setAnnouncement("Search request failed. Retry available.");
          return;
        }

        if (queryFn) {
          queryFn(nextQuery)
            .then((fetched) => {
              if (requestSeqRef.current !== seq) return;
              setResults(fetched);
              setIsLoading(false);
              setLastLatencyMs(220);
              setActiveIndex(0);
              setAnnouncement(`${fetched.length} results available.`);
            })
            .catch(() => {
              if (requestSeqRef.current !== seq) return;
              setIsLoading(false);
              setQueryError("Failed to query remote catalog.");
            });
          return;
        }

        const source = catalogSnapshot ?? catalogRef.current;
        const filtered = filterCatalog(source, nextQuery);
        setResults(filtered);
        setIsLoading(false);
        setLastLatencyMs(220);
        setActiveIndex(0);
        setAnnouncement(
          filtered.length === 1
            ? "1 module matched."
            : `${filtered.length} modules matched.`,
        );
      }, 220);
    },
    [queryFn],
  );

  const selectedOptions = useMemo(() => {
    const map = new Map(catalog.map((o) => [o.id, o]));
    return selectedIds
      .map((id) => map.get(id))
      .filter((item): item is AsyncComboboxOption => item !== undefined);
  }, [catalog, selectedIds]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const trimmedQuery = query.trim();
  const hasExactMatch = useMemo(() => {
    if (!trimmedQuery) return true;
    const lowered = trimmedQuery.toLowerCase();
    return catalog.some((item) => item.label.toLowerCase() === lowered);
  }, [catalog, trimmedQuery]);

  const showCreateRow =
    allowCreate && !queryError && trimmedQuery.length > 0 && !hasExactMatch;

  const groupedResults = useMemo(() => {
    const buckets = new Map<string, AsyncComboboxOption[]>();
    for (const item of results) {
      const list = buckets.get(item.group) ?? [];
      list.push(item);
      buckets.set(item.group, list);
    }

    const orderedGroups: Array<{
      name: string;
      items: AsyncComboboxOption[];
    }> = [];
    for (const groupName of GROUP_ORDER) {
      const items = buckets.get(groupName);
      if (items && items.length > 0) {
        orderedGroups.push({ name: groupName, items });
        buckets.delete(groupName);
      }
    }
    for (const [name, items] of buckets.entries()) {
      if (items.length > 0) {
        orderedGroups.push({ name, items });
      }
    }
    return orderedGroups;
  }, [results]);

  const flatRows = useMemo<FlatRow[]>(() => {
    const rows: FlatRow[] = [];
    for (const group of groupedResults) {
      for (const option of group.items) {
        rows.push({ kind: "option", option });
      }
    }
    if (showCreateRow) {
      rows.push({ kind: "create", label: trimmedQuery });
    }
    return rows;
  }, [groupedResults, showCreateRow, trimmedQuery]);

  const clampedActiveIndex =
    flatRows.length === 0
      ? -1
      : Math.min(Math.max(0, activeIndex), flatRows.length - 1);

  const optionIndexById = useMemo(() => {
    const map = new Map<string, number>();
    flatRows.forEach((row, index) => {
      if (row.kind === "option") {
        map.set(row.option.id, index);
      }
    });
    return map;
  }, [flatRows]);

  const createRowIndex = showCreateRow ? flatRows.length - 1 : -1;
  const createDomId = `${uid}-opt-create`;
  const isCreateActive = showCreateRow && createRowIndex === clampedActiveIndex;

  const listboxId = `${uid}-listbox`;
  const inputId = `${uid}-input`;

  const getRowDomId = useCallback(
    (row: FlatRow) =>
      row.kind === "option"
        ? `${uid}-opt-${row.option.id}`
        : `${uid}-opt-create`,
    [uid],
  );

  const activeDescendantId =
    isOpen && clampedActiveIndex >= 0 && flatRows[clampedActiveIndex]
      ? getRowDomId(flatRows[clampedActiveIndex])
      : undefined;

  const scrollRowIntoView = useCallback(
    (index: number) => {
      const row = flatRows[index];
      if (!row) return;
      const el = optionRefs.current.get(getRowDomId(row));
      el?.scrollIntoView({ block: "nearest" });
    },
    [flatRows, getRowDomId],
  );

  const toggleOption = useCallback(
    (option: AsyncComboboxOption) => {
      if (disabled) return;
      if (selectedSet.has(option.id)) {
        setSelectedIds((prev) => prev.filter((id) => id !== option.id));
        setAnnouncement(`Removed ${option.label}.`);
      } else {
        if (selectedIds.length >= maxSelected) {
          setAnnouncement(`Maximum of ${maxSelected} selections reached.`);
          return;
        }
        setSelectedIds((prev) => [...prev, option.id]);
        setAnnouncement(`Selected ${option.label}.`);
      }
      inputRef.current?.focus();
    },
    [disabled, maxSelected, selectedIds.length, selectedSet, setSelectedIds],
  );

  const handleCreate = useCallback(
    (rawLabel: string) => {
      const label = rawLabel.trim();
      if (!label || disabled) return;
      const customFromProp = onCreateOption?.(label);
      const created: AsyncComboboxOption = customFromProp ?? {
        id: `custom-${createCounterRef.current++}-${label
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")}`,
        label,
        group: "Custom",
        badge: "New",
        description: "Created inline in current session",
        created: true,
      };

      const nextCatalog = [...catalogRef.current, created];
      setCreatedOptions((prev) => [...prev, created]);
      if (selectedIds.length < maxSelected) {
        setSelectedIds((prev) => [...prev, created.id]);
      }
      setQuery("");
      setAnnouncement(`Created and selected ${created.label}.`);
      runAsyncQuery("", simulateError, nextCatalog);
      inputRef.current?.focus();
    },
    [
      disabled,
      maxSelected,
      onCreateOption,
      runAsyncQuery,
      selectedIds.length,
      setSelectedIds,
      simulateError,
    ],
  );

  const handleQueryChange = useCallback(
    (next: string) => {
      if (disabled) return;
      setQuery(next);
      setIsOpen(true);
      runAsyncQuery(next, simulateError);
    },
    [disabled, runAsyncQuery, simulateError],
  );

  const handleToggleErrorSim = useCallback(() => {
    if (disabled) return;
    const nextSim = !simulateError;
    setSimulateError(nextSim);
    setIsOpen(true);
    runAsyncQuery(query, nextSim);
  }, [disabled, query, runAsyncQuery, simulateError]);

  const handleInlineRetry = useCallback(() => {
    if (disabled) return;
    setSimulateError(false);
    setIsOpen(true);
    runAsyncQuery(query, false);
  }, [disabled, query, runAsyncQuery]);

  const handleInputKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (disabled) return;

      if (e.key === "Backspace" && query.length === 0 && selectedIds.length > 0) {
        e.preventDefault();
        const removedId = selectedIds[selectedIds.length - 1];
        const removedOpt = catalogRef.current.find((o) => o.id === removedId);
        setSelectedIds((prev) => prev.slice(0, -1));
        if (removedOpt) setAnnouncement(`Removed ${removedOpt.label}.`);
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (!isOpen) {
          setIsOpen(true);
          return;
        }
        if (flatRows.length === 0) return;
        const nextIdx = (clampedActiveIndex + 1) % flatRows.length;
        setActiveIndex(nextIdx);
        scrollRowIntoView(nextIdx);
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        if (!isOpen) {
          setIsOpen(true);
          return;
        }
        if (flatRows.length === 0) return;
        const nextIdx =
          (clampedActiveIndex - 1 + flatRows.length) % flatRows.length;
        setActiveIndex(nextIdx);
        scrollRowIntoView(nextIdx);
        return;
      }

      if (e.key === "Home" && isOpen && flatRows.length > 0) {
        e.preventDefault();
        setActiveIndex(0);
        scrollRowIntoView(0);
        return;
      }

      if (e.key === "End" && isOpen && flatRows.length > 0) {
        e.preventDefault();
        const last = flatRows.length - 1;
        setActiveIndex(last);
        scrollRowIntoView(last);
        return;
      }

      if (e.key === "Enter") {
        if (!isOpen) {
          setIsOpen(true);
          return;
        }
        if (clampedActiveIndex >= 0 && flatRows[clampedActiveIndex]) {
          e.preventDefault();
          const row = flatRows[clampedActiveIndex];
          if (row.kind === "option") {
            toggleOption(row.option);
          } else {
            handleCreate(row.label);
          }
        }
        return;
      }

      if (e.key === "Escape") {
        if (isOpen) {
          e.preventDefault();
          setIsOpen(false);
        } else if (query.length > 0) {
          e.preventDefault();
          handleQueryChange("");
        }
      }
    },
    [
      clampedActiveIndex,
      disabled,
      flatRows,
      handleCreate,
      handleQueryChange,
      isOpen,
      query.length,
      scrollRowIntoView,
      selectedIds,
      setSelectedIds,
      toggleOption,
    ],
  );

  if (state !== "ready") {
    return (
      <ProShell className={className}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Hydrating remote module catalog"
              : state === "empty"
                ? "No catalog options connected"
                : "Catalog endpoint unreachable"
          }
          detail={
            state === "empty"
              ? "Connect a datasource or allow inline creation to populate selections."
              : state === "error"
                ? "Could not reach the search index. Retry to reconnect."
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
      {/* Screen-reader live status */}
      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
            <Sparkles size={13} />
          </span>
          <div className="min-w-0">
            <label
              htmlFor={inputId}
              className="block truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]"
            >
              {title}
            </label>
            <p className="truncate font-mono text-[10px] text-[var(--muted)]">
              {selectedIds.length}/{maxSelected} selected · {lastLatencyMs}ms
              debounce
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-pressed={simulateError}
          onClick={handleToggleErrorSim}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition"
          style={
            simulateError
              ? {
                  borderColor: "color-mix(in srgb, #ef4444 45%, transparent)",
                  background: "color-mix(in srgb, #ef4444 14%, transparent)",
                  color: "color-mix(in srgb, #ef4444 82%, var(--fg))",
                }
              : {
                  borderColor: "var(--border)",
                  background: "var(--surface)",
                  color: "var(--muted)",
                }
          }
        >
          <WifiOff size={11} />
          <span>Simulate API Error</span>
        </button>
      </div>

      {/* Combobox Input + Selected Chips */}
      <div className="p-3">
        <div
          onClick={() => {
            if (!disabled) {
              setIsOpen(true);
              inputRef.current?.focus();
            }
          }}
          className="flex min-h-[42px] flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 transition focus-within:border-[var(--accent)]"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {selectedOptions.map((item) => (
              <motion.span
                key={item.id}
                layout={!reduced}
                initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.82 }}
                transition={snappy}
                className="inline-flex max-w-full items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium"
                style={{
                  background: item.created
                    ? "var(--accent-soft)"
                    : "var(--surface)",
                  borderColor: item.created
                    ? "color-mix(in srgb, var(--accent) 40%, transparent)"
                    : "var(--border-hi)",
                  color: "var(--fg)",
                }}
              >
                <span className="truncate">{item.label}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleOption(item);
                  }}
                  aria-label={`Remove ${item.label}`}
                  className="ml-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-[var(--surface-3)] hover:text-[var(--fg)]"
                >
                  <X size={9} />
                </button>
              </motion.span>
            ))}
          </AnimatePresence>

          <div className="flex min-w-[120px] flex-1 items-center gap-1.5 py-0.5">
            {isLoading ? (
              <Loader2
                size={13}
                className="shrink-0 animate-spin text-[var(--accent)]"
                aria-hidden="true"
              />
            ) : (
              <Search
                size={13}
                className="shrink-0 text-[var(--muted)]"
                aria-hidden="true"
              />
            )}
            <input
              ref={inputRef}
              id={inputId}
              type="text"
              role="combobox"
              aria-expanded={isOpen}
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-haspopup="listbox"
              aria-activedescendant={activeDescendantId}
              aria-busy={isLoading}
              disabled={disabled}
              value={query}
              onFocus={() => setIsOpen(true)}
              onChange={(e) => handleQueryChange(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={
                selectedIds.length === 0 ? placeholder : "Filter or add…"
              }
              className="min-w-0 flex-1 bg-transparent text-[12px] font-medium text-[var(--fg)] placeholder:text-[var(--muted)] focus:outline-none"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleQueryChange("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear search query"
                className="rounded p-0.5 text-[var(--muted)] hover:text-[var(--fg)]"
              >
                <X size={12} />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen((prev) => !prev);
              }}
              aria-label={isOpen ? "Collapse options" : "Expand options"}
              className="rounded p-0.5 text-[var(--muted)] transition hover:text-[var(--fg)]"
            >
              <ChevronDown
                size={13}
                className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Listbox Panel */}
        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={snappy}
              className="mt-2 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60"
            >
              {/* Status Strip */}
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-1.5 text-[10.5px] text-[var(--muted)]">
                <span className="flex items-center gap-1.5 font-mono">
                  {isLoading ? (
                    <>
                      <Loader2
                        size={10}
                        className="animate-spin text-[var(--accent)]"
                      />
                      Querying server…
                    </>
                  ) : queryError ? (
                    <span
                      style={{
                        color: "color-mix(in srgb, #ef4444 82%, var(--fg))",
                      }}
                    >
                      Request failed
                    </span>
                  ) : (
                    <>
                      {results.length}{" "}
                      {results.length === 1 ? "option" : "options"}
                      {trimmedQuery ? ` for “${trimmedQuery}”` : ""}
                    </>
                  )}
                </span>
                <span className="hidden font-mono text-[9.5px] text-[var(--muted-2)] @sm:inline">
                  ↑↓ navigate · ↵ toggle · ⌫ pop
                </span>
              </div>

              {queryError ? (
                <div
                  role="alert"
                  className="flex flex-col items-center justify-center gap-2 px-4 py-6 text-center"
                >
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-xl border"
                    style={{
                      borderColor:
                        "color-mix(in srgb, #ef4444 35%, transparent)",
                      background:
                        "color-mix(in srgb, #ef4444 12%, transparent)",
                      color: "color-mix(in srgb, #ef4444 82%, var(--fg))",
                    }}
                  >
                    <AlertTriangle size={14} />
                  </span>
                  <p className="text-[12px] font-semibold text-[var(--fg)]">
                    Catalog Query Failed
                  </p>
                  <p className="max-w-xs text-[11px] text-[var(--muted)]">
                    {queryError}
                  </p>
                  <button
                    type="button"
                    onClick={handleInlineRetry}
                    className="mt-0.5 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hi)] bg-[var(--surface)] px-3 py-1 text-[11px] font-semibold text-[var(--fg)] transition hover:border-[var(--accent)]"
                  >
                    <RotateCcw size={11} />
                    Retry Query
                  </button>
                </div>
              ) : (
                <div
                  id={listboxId}
                  role="listbox"
                  aria-multiselectable="true"
                  aria-label="Async module options"
                  className="max-h-[244px] overflow-y-auto p-1.5"
                >
                  {groupedResults.map((group) => {
                    const groupHeaderId = `${uid}-grp-${group.name.replace(/\s+/g, "-").toLowerCase()}`;
                    return (
                      <div
                        key={group.name}
                        role="group"
                        aria-labelledby={groupHeaderId}
                        className="mb-1.5 last:mb-0"
                      >
                        <div
                          id={groupHeaderId}
                          className="flex items-center justify-between px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]"
                        >
                          <span>{group.name}</span>
                          <span className="font-mono text-[9.5px] text-[var(--muted-2)]">
                            {group.items.length}
                          </span>
                        </div>
                        <div className="space-y-0.5">
                          {group.items.map((option) => {
                            const rowIdx = optionIndexById.get(option.id) ?? -1;
                            const isSelected = selectedSet.has(option.id);
                            const isActive = rowIdx === clampedActiveIndex;
                            const domId = `${uid}-opt-${option.id}`;
                            return (
                              <div
                                key={option.id}
                                ref={(el) => {
                                  if (el) optionRefs.current.set(domId, el);
                                  else optionRefs.current.delete(domId);
                                }}
                                id={domId}
                                role="option"
                                aria-selected={isSelected}
                                onMouseEnter={() => setActiveIndex(rowIdx)}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => toggleOption(option)}
                                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition ${
                                  isActive
                                    ? "bg-[var(--surface-3)]"
                                    : "hover:bg-[var(--surface-3)]/60"
                                }`}
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <span
                                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded border transition"
                                    style={
                                      isSelected
                                        ? {
                                            background: "var(--accent)",
                                            borderColor: "var(--accent)",
                                            color: "var(--accent-fg)",
                                          }
                                        : {
                                            background: "var(--surface)",
                                            borderColor: "var(--border-hi)",
                                          }
                                    }
                                  >
                                    {isSelected && (
                                      <Check size={10} strokeWidth={3} />
                                    )}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="truncate text-[12px] font-medium text-[var(--fg)]">
                                        {option.label}
                                      </span>
                                      {option.badge && (
                                        <span className="shrink-0 rounded bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[9.5px] text-[var(--muted)] border border-[var(--border)]">
                                          {option.badge}
                                        </span>
                                      )}
                                    </div>
                                    {option.description && (
                                      <p className="truncate text-[10.5px] text-[var(--muted)]">
                                        {option.description}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                {isActive && (
                                  <span className="hidden shrink-0 font-mono text-[9.5px] text-[var(--muted)] @sm:inline">
                                    {isSelected ? "Remove" : "Select"}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  {showCreateRow && (
                    <div
                      ref={(el) => {
                        if (el) optionRefs.current.set(createDomId, el);
                        else optionRefs.current.delete(createDomId);
                      }}
                      id={createDomId}
                      role="option"
                      aria-selected={false}
                      onMouseEnter={() => setActiveIndex(createRowIndex)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleCreate(trimmedQuery)}
                      className="mt-1 flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition"
                      style={{
                        borderColor: isCreateActive
                          ? "color-mix(in srgb, var(--accent) 55%, transparent)"
                          : "color-mix(in srgb, var(--accent) 26%, transparent)",
                        background: isCreateActive
                          ? "var(--accent-soft)"
                          : "color-mix(in srgb, var(--accent) 8%, transparent)",
                      }}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[var(--accent)] text-[var(--accent-fg)]">
                          <Plus size={11} strokeWidth={2.5} />
                        </span>
                        <span className="truncate text-[12px] font-semibold text-[var(--fg)]">
                          Create &ldquo;{trimmedQuery}&rdquo;
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-[var(--muted)]">
                        Enter ↵
                      </span>
                    </div>
                  )}

                  {!isLoading && flatRows.length === 0 && (
                    <div className="px-3 py-6 text-center text-[11.5px] text-[var(--muted)]">
                      No modules match &ldquo;{trimmedQuery}&rdquo;.
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Footer actions */}
        {selectedIds.length > 0 && (
          <div className="mt-2.5 flex items-center justify-between gap-2 px-0.5 text-[10.5px] text-[var(--muted)]">
            <span className="truncate font-mono">
              Active: {selectedOptions.map((o) => o.label).join(", ")}
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedIds([]);
                setAnnouncement("Cleared all selections.");
                inputRef.current?.focus();
              }}
              className="shrink-0 font-medium text-[var(--muted)] transition hover:text-[var(--fg)]"
            >
              Clear all
            </button>
          </div>
        )}
      </div>
    </ProShell>
  );
}

export default ProAsyncCombobox;
