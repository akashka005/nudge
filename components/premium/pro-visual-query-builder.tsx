"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Braces,
  Check,
  Copy,
  Database,
  Filter,
  FolderPlus,
  Plus,
  Trash2,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type QueryCombinator = "AND" | "OR";
export type QueryFieldKey = "plan" | "mrr" | "region" | "status";
export type QueryOperator = "=" | "!=" | ">" | ">=" | "<" | "<=";
export type QueryPreviewMode = "sql" | "json";

export interface QueryRule {
  type: "rule";
  id: string;
  field: QueryFieldKey;
  operator: QueryOperator;
  value: string | number;
}

export interface QueryGroup {
  type: "group";
  id: string;
  combinator: QueryCombinator;
  children: QueryNode[];
}

export type QueryNode = QueryRule | QueryGroup;

export interface ProVisualQueryBuilderProps {
  title?: string;
  value?: QueryGroup;
  defaultValue?: QueryGroup;
  onChange?: (next: QueryGroup) => void;
  previewMode?: QueryPreviewMode;
  defaultPreviewMode?: QueryPreviewMode;
  onPreviewModeChange?: (mode: QueryPreviewMode) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

interface FieldSchema {
  key: QueryFieldKey;
  label: string;
  kind: "enum" | "number";
  operators: readonly QueryOperator[];
  options?: readonly string[];
  defaultValue: string | number;
}

const FIELD_SCHEMAS: Record<QueryFieldKey, FieldSchema> = {
  plan: {
    key: "plan",
    label: "plan",
    kind: "enum",
    operators: ["=", "!="],
    options: ["pro", "enterprise", "free"],
    defaultValue: "pro",
  },
  mrr: {
    key: "mrr",
    label: "mrr",
    kind: "number",
    operators: [">", ">=", "<", "<=", "="],
    defaultValue: 1000,
  },
  region: {
    key: "region",
    label: "region",
    kind: "enum",
    operators: ["=", "!="],
    options: ["US", "EU", "APAC"],
    defaultValue: "US",
  },
  status: {
    key: "status",
    label: "status",
    kind: "enum",
    operators: ["=", "!="],
    options: ["active", "churned", "trial"],
    defaultValue: "active",
  },
};

const FIELD_ORDER: readonly QueryFieldKey[] = [
  "plan",
  "mrr",
  "region",
  "status",
];

export const DEFAULT_QUERY_GROUP: QueryGroup = {
  type: "group",
  id: "grp-root",
  combinator: "AND",
  children: [
    {
      type: "rule",
      id: "rule-1",
      field: "status",
      operator: "=",
      value: "active",
    },
    {
      type: "rule",
      id: "rule-2",
      field: "mrr",
      operator: ">",
      value: 1000,
    },
    {
      type: "group",
      id: "grp-nested-1",
      combinator: "OR",
      children: [
        {
          type: "rule",
          id: "rule-3",
          field: "plan",
          operator: "=",
          value: "enterprise",
        },
        {
          type: "rule",
          id: "rule-4",
          field: "region",
          operator: "=",
          value: "US",
        },
      ],
    },
  ],
};

interface SyntheticAccount {
  plan: "pro" | "enterprise" | "free";
  mrr: number;
  region: "US" | "EU" | "APAC";
  status: "active" | "churned" | "trial";
}

function buildDeterministicAccounts(total: number): SyntheticAccount[] {
  const accounts: SyntheticAccount[] = [];
  let seed = 48271;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < total; i++) {
    const rPlan = nextRand();
    const plan: SyntheticAccount["plan"] =
      rPlan < 0.24 ? "enterprise" : rPlan < 0.68 ? "pro" : "free";

    const rReg = nextRand();
    const region: SyntheticAccount["region"] =
      rReg < 0.52 ? "US" : rReg < 0.82 ? "EU" : "APAC";

    const rStat = nextRand();
    const status: SyntheticAccount["status"] =
      rStat < 0.72 ? "active" : rStat < 0.88 ? "trial" : "churned";

    const mrrBase =
      plan === "enterprise"
        ? 2200 + Math.round(nextRand() * 6800)
        : plan === "pro"
          ? 240 + Math.round(nextRand() * 1960)
          : 0;

    accounts.push({ plan, mrr: mrrBase, region, status });
  }
  return accounts;
}

const SAMPLE_POOL_SIZE = 1200;
const SYNTHETIC_ACCOUNTS = buildDeterministicAccounts(SAMPLE_POOL_SIZE);

function evaluateRule(rule: QueryRule, account: SyntheticAccount): boolean {
  const actual = account[rule.field];
  if (typeof actual === "number") {
    const target = Number(rule.value);
    if (Number.isNaN(target)) return true;
    switch (rule.operator) {
      case ">":
        return actual > target;
      case ">=":
        return actual >= target;
      case "<":
        return actual < target;
      case "<=":
        return actual <= target;
      case "!=":
        return actual !== target;
      case "=":
      default:
        return actual === target;
    }
  }
  const targetStr = String(rule.value);
  return rule.operator === "!=" ? actual !== targetStr : actual === targetStr;
}

function evaluateGroup(group: QueryGroup, account: SyntheticAccount): boolean {
  if (group.children.length === 0) return true;
  if (group.combinator === "AND") {
    return group.children.every((child) =>
      child.type === "rule"
        ? evaluateRule(child, account)
        : evaluateGroup(child, account),
    );
  }
  return group.children.some((child) =>
    child.type === "rule"
      ? evaluateRule(child, account)
      : evaluateGroup(child, account),
  );
}

function formatSqlWhere(group: QueryGroup, depth = 0): string {
  if (group.children.length === 0) return "1 = 1";
  const parts = group.children.map((child) => {
    if (child.type === "rule") {
      const schema = FIELD_SCHEMAS[child.field];
      const formattedVal =
        schema.kind === "number"
          ? String(Number(child.value) || 0)
          : `'${String(child.value).replace(/'/g, "''")}'`;
      return `${child.field} ${child.operator} ${formattedVal}`;
    }
    const inner = formatSqlWhere(child, depth + 1);
    return `(\n${"  ".repeat(depth + 1)}${inner}\n${"  ".repeat(depth)})`;
  });
  const joiner = `\n${"  ".repeat(depth)}${group.combinator} `;
  return parts.join(joiner);
}

function countRules(group: QueryGroup): number {
  return group.children.reduce(
    (sum, child) => sum + (child.type === "rule" ? 1 : countRules(child)),
    0,
  );
}

function updateGroupById(
  group: QueryGroup,
  targetId: string,
  updater: (target: QueryGroup) => QueryGroup,
): QueryGroup {
  if (group.id === targetId) return updater(group);
  return {
    ...group,
    children: group.children.map((child) =>
      child.type === "group" ? updateGroupById(child, targetId, updater) : child,
    ),
  };
}

function updateRuleById(
  group: QueryGroup,
  ruleId: string,
  updater: (rule: QueryRule) => QueryRule,
): QueryGroup {
  return {
    ...group,
    children: group.children.map((child) => {
      if (child.type === "rule") {
        return child.id === ruleId ? updater(child) : child;
      }
      return updateRuleById(child, ruleId, updater);
    }),
  };
}

function removeNodeById(group: QueryGroup, nodeId: string): QueryGroup {
  return {
    ...group,
    children: group.children
      .filter((child) => child.id !== nodeId)
      .map((child) =>
        child.type === "group" ? removeNodeById(child, nodeId) : child,
      ),
  };
}

export function ProVisualQueryBuilder({
  title = "Visual Query Builder",
  value,
  defaultValue = DEFAULT_QUERY_GROUP,
  onChange,
  previewMode,
  defaultPreviewMode = "sql",
  onPreviewModeChange,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProVisualQueryBuilderProps) {
  const uid = useId();
  const { snappy, reduced } = useProMotion();

  const [rootGroup, setRootGroup] = useControllable<QueryGroup>(
    value,
    defaultValue,
    onChange,
  );
  const [activeTab, setActiveTab] = useControllable<QueryPreviewMode>(
    previewMode,
    defaultPreviewMode,
    onPreviewModeChange,
  );

  const [seq, setSeq] = useState(10);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const matchStats = useMemo(() => {
    let matched = 0;
    for (const acc of SYNTHETIC_ACCOUNTS) {
      if (evaluateGroup(rootGroup, acc)) matched++;
    }
    const pct = Math.round((matched / SAMPLE_POOL_SIZE) * 1000) / 10;
    return { matched, pct };
  }, [rootGroup]);

  const totalRules = useMemo(() => countRules(rootGroup), [rootGroup]);

  const sqlOutput = useMemo(
    () => `SELECT *\nFROM accounts\nWHERE\n  ${formatSqlWhere(rootGroup, 1)};`,
    [rootGroup],
  );

  const jsonOutput = useMemo(
    () => JSON.stringify(rootGroup, null, 2),
    [rootGroup],
  );

  const toggleCombinator = useCallback(
    (groupId: string) => {
      if (disabled) return;
      setRootGroup((prev) =>
        updateGroupById(prev, groupId, (g) => ({
          ...g,
          combinator: g.combinator === "AND" ? "OR" : "AND",
        })),
      );
    },
    [disabled, setRootGroup],
  );

  const addRuleToGroup = useCallback(
    (groupId: string) => {
      if (disabled) return;
      const nextId = `rule-${seq}`;
      setSeq((n) => n + 1);
      const newRule: QueryRule = {
        type: "rule",
        id: nextId,
        field: "plan",
        operator: "=",
        value: "pro",
      };
      setRootGroup((prev) =>
        updateGroupById(prev, groupId, (g) => ({
          ...g,
          children: [...g.children, newRule],
        })),
      );
    },
    [disabled, seq, setRootGroup],
  );

  const addSubGroupToGroup = useCallback(
    (groupId: string) => {
      if (disabled) return;
      const grpId = `grp-${seq}`;
      const ruleId = `rule-${seq + 1}`;
      setSeq((n) => n + 2);
      const newSub: QueryGroup = {
        type: "group",
        id: grpId,
        combinator: "OR",
        children: [
          {
            type: "rule",
            id: ruleId,
            field: "region",
            operator: "=",
            value: "EU",
          },
        ],
      };
      setRootGroup((prev) =>
        updateGroupById(prev, groupId, (g) => ({
          ...g,
          children: [...g.children, newSub],
        })),
      );
    },
    [disabled, seq, setRootGroup],
  );

  const handleFieldChange = useCallback(
    (ruleId: string, nextField: QueryFieldKey) => {
      if (disabled) return;
      const schema = FIELD_SCHEMAS[nextField];
      setRootGroup((prev) =>
        updateRuleById(prev, ruleId, (rule) => ({
          ...rule,
          field: nextField,
          operator: schema.operators[0],
          value: schema.defaultValue,
        })),
      );
    },
    [disabled, setRootGroup],
  );

  const handleOperatorChange = useCallback(
    (ruleId: string, nextOp: QueryOperator) => {
      if (disabled) return;
      setRootGroup((prev) =>
        updateRuleById(prev, ruleId, (rule) => ({
          ...rule,
          operator: nextOp,
        })),
      );
    },
    [disabled, setRootGroup],
  );

  const handleValueChange = useCallback(
    (ruleId: string, nextVal: string | number) => {
      if (disabled) return;
      setRootGroup((prev) =>
        updateRuleById(prev, ruleId, (rule) => ({
          ...rule,
          value: nextVal,
        })),
      );
    },
    [disabled, setRootGroup],
  );

  const handleRemoveNode = useCallback(
    (nodeId: string) => {
      if (disabled) return;
      setRootGroup((prev) => removeNodeById(prev, nodeId));
    },
    [disabled, setRootGroup],
  );

  const handleCopyPreview = useCallback(() => {
    if (disabled) return;
    const text = activeTab === "sql" ? sqlOutput : jsonOutput;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 1600);
  }, [activeTab, disabled, jsonOutput, sqlOutput]);

  if (state !== "ready") {
    return (
      <ProShell className={className}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Hydrating query schema"
              : state === "empty"
                ? "No filter conditions"
                : "Query engine error"
          }
          detail={
            state === "empty"
              ? "Add a rule or nested boolean group to segment accounts."
              : state === "error"
                ? "Unable to compile AST preview."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const renderGroup = (group: QueryGroup, depth: number) => {
    const isRoot = depth === 0;
    const isAnd = group.combinator === "AND";

    return (
      <motion.div
        key={group.id}
        layout
        initial={reduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
        transition={snappy}
        className={`rounded-xl border p-2.5 ${
          isRoot
            ? "border-[var(--border)] bg-[var(--surface-2)]/50"
            : "border-[var(--border-hi)] bg-[var(--surface)] shadow-sm"
        }`}
      >
        {/* Group Header Controls */}
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <motion.button
              type="button"
              whileTap={reduced ? undefined : { scale: 0.95 }}
              onClick={() => toggleCombinator(group.id)}
              aria-label={`Toggle combinator, currently ${group.combinator}`}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-bold tracking-wide transition ${
                isAnd
                  ? "bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm"
                  : "border border-[var(--border-hi)] bg-[var(--surface-3)] text-[var(--fg)]"
              }`}
            >
              {group.combinator}
            </motion.button>
            <span className="text-[10.5px] text-[var(--muted)]">
              {isAnd ? "Match all" : "Match any"}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => addRuleToGroup(group.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
            >
              <Plus size={11} />
              Rule
            </button>
            {depth < 2 && (
              <button
                type="button"
                onClick={() => addSubGroupToGroup(group.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
              >
                <FolderPlus size={11} />
                Group
              </button>
            )}
            {!isRoot && (
              <button
                type="button"
                onClick={() => handleRemoveNode(group.id)}
                aria-label="Remove nested group"
                className="rounded-lg p-1 text-[var(--muted)] transition hover:bg-red-500/10 hover:text-red-400"
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
        </div>

        {/* Group Children List */}
        <div className="space-y-1.5 border-l-2 border-[var(--border-hi)] pl-2.5">
          <AnimatePresence initial={false}>
            {group.children.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--border)] px-3 py-2 text-[11px] text-[var(--muted)]">
                Empty group — add a rule to narrow results.
              </div>
            ) : (
              group.children.map((child, idx) => (
                <div key={child.id} className="space-y-1.5">
                  {idx > 0 && (
                    <div className="flex items-center gap-1.5 pl-0.5">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                          isAnd
                            ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "bg-[var(--surface-3)] text-[var(--muted)]"
                        }`}
                      >
                        {group.combinator}
                      </span>
                    </div>
                  )}

                  {child.type === "rule" ? (
                    <motion.div
                      layout
                      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={snappy}
                      className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1.5"
                    >
                      {/* Field Selector */}
                      <select
                        value={child.field}
                        onChange={(e) =>
                          handleFieldChange(
                            child.id,
                            e.target.value as QueryFieldKey,
                          )
                        }
                        aria-label="Field"
                        className="h-7 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 font-mono text-[11px] font-semibold text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
                      >
                        {FIELD_ORDER.map((fk) => (
                          <option key={fk} value={fk}>
                            {FIELD_SCHEMAS[fk].label}
                          </option>
                        ))}
                      </select>

                      {/* Field-Aware Operator Selector */}
                      <select
                        value={child.operator}
                        onChange={(e) =>
                          handleOperatorChange(
                            child.id,
                            e.target.value as QueryOperator,
                          )
                        }
                        aria-label="Operator"
                        className="h-7 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 font-mono text-[11px] text-[var(--accent)] focus:border-[var(--accent)] focus:outline-none"
                      >
                        {FIELD_SCHEMAS[child.field].operators.map((op) => (
                          <option key={op} value={op}>
                            {op}
                          </option>
                        ))}
                      </select>

                      {/* Field-Aware Value Control */}
                      {FIELD_SCHEMAS[child.field].kind === "number" ? (
                        <div className="flex h-7 min-w-[82px] flex-1 items-center rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 focus-within:border-[var(--accent)]">
                          <span className="mr-1 font-mono text-[10.5px] text-[var(--muted)]">
                            $
                          </span>
                          <input
                            type="number"
                            value={child.value}
                            min={0}
                            step={100}
                            onChange={(e) =>
                              handleValueChange(
                                child.id,
                                e.target.value === ""
                                  ? 0
                                  : Number(e.target.value),
                              )
                            }
                            aria-label={`${child.field} value`}
                            className="w-full min-w-0 bg-transparent font-mono text-[11px] text-[var(--fg)] focus:outline-none"
                          />
                        </div>
                      ) : (
                        <select
                          value={String(child.value)}
                          onChange={(e) =>
                            handleValueChange(child.id, e.target.value)
                          }
                          aria-label={`${child.field} value`}
                          className="h-7 min-w-[86px] flex-1 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 font-mono text-[11px] text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
                        >
                          {(FIELD_SCHEMAS[child.field].options ?? []).map(
                            (opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ),
                          )}
                        </select>
                      )}

                      <button
                        type="button"
                        onClick={() => handleRemoveNode(child.id)}
                        aria-label={`Remove ${child.field} rule`}
                        className="ml-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--muted)] transition hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 size={12} />
                      </button>
                    </motion.div>
                  ) : (
                    renderGroup(child, depth + 1)
                  )}
                </div>
              ))
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    );
  };

  return (
    <ProShell
      className={`@container flex flex-col ${disabled ? "pointer-events-none opacity-60" : ""} ${className}`}
    >
      {/* Top Header & Live Match-Count Estimate */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
            <Filter size={13} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </p>
            <p className="truncate text-[10.5px] text-[var(--muted)]">
              {totalRules} {totalRules === 1 ? "condition" : "conditions"} ·
              nested AST
            </p>
          </div>
        </div>

        {/* Live Match Estimate Pill */}
        <div className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1">
          <Database size={11} className="text-[var(--accent)]" />
          <span className="font-mono text-[11px] font-semibold text-[var(--fg)]">
            ~{matchStats.matched.toLocaleString()}
          </span>
          <span className="font-mono text-[10px] text-[var(--muted)]">
            / {SAMPLE_POOL_SIZE.toLocaleString()} ({matchStats.pct}%)
          </span>
        </div>
      </div>

      {/* Match Coverage Meter */}
      <div className="h-1 w-full bg-[var(--surface-3)]">
        <motion.div
          initial={false}
          animate={{ width: `${matchStats.pct}%` }}
          transition={snappy}
          className="h-full bg-[var(--accent)]"
        />
      </div>

      {/* Responsive Split: Visual Groups + Live SQL / JSON AST Preview */}
      <div className="grid grid-cols-1 gap-3 p-3.5 @2xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)]">
        <div className="min-w-0">{renderGroup(rootGroup, 0)}</div>

        {/* Synchronized Code Preview Card */}
        <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-2.5 py-2">
            <div
              role="tablist"
              aria-label="Query preview format"
              className="flex items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-0.5"
            >
              {(
                [
                  { id: "sql", label: "SQL", Icon: Database },
                  { id: "json", label: "JSON AST", Icon: Braces },
                ] as const
              ).map(({ id, label, Icon }) => {
                const isSelected = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTab(id)}
                    className={`relative inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-semibold transition ${
                      isSelected
                        ? "text-[var(--accent-fg)]"
                        : "text-[var(--muted)] hover:text-[var(--fg)]"
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId={`${uid}-query-preview-tab`}
                        transition={snappy}
                        className="absolute inset-0 rounded-md bg-[var(--accent)]"
                      />
                    )}
                    <Icon size={11} className="relative z-10" />
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleCopyPreview}
              aria-label={`Copy ${activeTab.toUpperCase()} query`}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[10.5px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
            >
              {copied ? (
                <>
                  <Check size={11} className="text-emerald-500" />
                  <span className="text-emerald-500">Copied</span>
                </>
              ) : (
                <>
                  <Copy size={11} />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          <pre className="max-h-[240px] flex-1 overflow-auto p-3 font-mono text-[11px] leading-relaxed text-[var(--fg-2)]">
            <code>{activeTab === "sql" ? sqlOutput : jsonOutput}</code>
          </pre>
        </div>
      </div>
    </ProShell>
  );
}

export default ProVisualQueryBuilder;
