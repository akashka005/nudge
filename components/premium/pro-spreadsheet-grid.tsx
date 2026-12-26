"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type UIEvent,
} from "react";
import { motion } from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Calculator,
  Check,
  Redo2,
  RotateCcw,
  Sigma,
  Table2,
  Undo2,
  X,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type SpreadsheetColKey = "A" | "B" | "C" | "D" | "E";

export interface SpreadsheetRow {
  /** 1-based stable row identifier matching cell coordinates (e.g. C1). */
  rowNum: number;
  A: string;
  B: string;
  C: string;
  D: string;
  E: string;
}

export interface SpreadsheetSort {
  col: SpreadsheetColKey;
  direction: "asc" | "desc";
}

export interface ProSpreadsheetGridProps {
  title?: string;
  rowCount?: number;
  initialRows?: SpreadsheetRow[];
  edits?: Record<string, string>;
  defaultEdits?: Record<string, string>;
  onEditsChange?: (edits: Record<string, string>) => void;
  sort?: SpreadsheetSort | null;
  defaultSort?: SpreadsheetSort | null;
  onSortChange?: (sort: SpreadsheetSort | null) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

interface ColumnDef {
  key: SpreadsheetColKey;
  label: string;
  align: "left" | "right";
  minWidth: number;
  numeric: boolean;
  format?: "currency" | "integer" | "text";
}

const COLUMNS: ColumnDef[] = [
  { key: "A", label: "Account", align: "left", minWidth: 118, numeric: false, format: "text" },
  { key: "B", label: "Tier", align: "left", minWidth: 82, numeric: false, format: "text" },
  { key: "C", label: "Units", align: "right", minWidth: 74, numeric: true, format: "integer" },
  { key: "D", label: "Rate ($)", align: "right", minWidth: 78, numeric: true, format: "currency" },
  { key: "E", label: "Total ($)", align: "right", minWidth: 96, numeric: true, format: "currency" },
];

const COL_INDEX: Record<SpreadsheetColKey, number> = {
  A: 0,
  B: 1,
  C: 2,
  D: 3,
  E: 4,
};

const ROW_HEIGHT = 32;
const OVERSCAN = 6;

const ACCOUNT_PREFIXES = [
  "acme",
  "linear",
  "vercel",
  "stripe",
  "planet",
  "raycast",
  "figma",
  "loom",
  "notion",
  "datadog",
  "supabase",
  "clerk",
  "resend",
  "modal",
  "neon",
  "turso",
];

const ACCOUNT_SUFFIXES = [
  "prod",
  "edge",
  "core",
  "api",
  "ml",
  "sync",
  "analytics",
  "eu",
  "us-east",
  "vault",
];

const TIERS = ["Enterprise", "Scale", "Pro", "Growth"];

/** Deterministic Mulberry32 PRNG for SSR-safe row generation. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateDefaultRows(count: number): SpreadsheetRow[] {
  const rand = mulberry32(20260409);
  const rows: SpreadsheetRow[] = new Array<SpreadsheetRow>(count);

  for (let i = 0; i < count; i++) {
    const rowNum = i + 1;
    const prefix = ACCOUNT_PREFIXES[Math.floor(rand() * ACCOUNT_PREFIXES.length)];
    const suffix = ACCOUNT_SUFFIXES[Math.floor(rand() * ACCOUNT_SUFFIXES.length)];
    const tier = TIERS[Math.floor(rand() * TIERS.length)];
    const units = Math.floor(25 + rand() * 480);
    const rateBase =
      tier === "Enterprise"
        ? 24
        : tier === "Scale"
          ? 16
          : tier === "Pro"
            ? 9
            : 5;
    const rate = Math.round((rateBase + rand() * 6) * 100) / 100;

    // Showcase real formulas in the opening rows so users immediately see live formula recalc
    const colE =
      rowNum === 6
        ? "=SUM(E1:E5)"
        : rowNum <= 12
          ? `=C${rowNum}*D${rowNum}`
          : String(Math.round(units * rate * 100) / 100);

    rows[i] = {
      rowNum,
      A: rowNum === 6 ? "Σ Top-5 Rollup" : `${prefix}-${suffix}-${String(rowNum).padStart(4, "0")}`,
      B: rowNum === 6 ? "Formula" : tier,
      C: rowNum === 6 ? "=SUM(C1:C5)" : String(units),
      D: rowNum === 6 ? "=AVG(D1:D5)" : rate.toFixed(2),
      E: colE,
    };
  }
  return rows;
}

interface EvalOutcome {
  kind: "number" | "text" | "error";
  num: number;
  display: string;
  isFormula: boolean;
}

interface HistoryEntry {
  cellKey: string;
  prevRaw: string;
  nextRaw: string;
}

type Token =
  | { type: "number"; value: number }
  | { type: "ident"; value: string }
  | { type: "op"; value: "+" | "-" | "*" | "/" }
  | { type: "paren"; value: "(" | ")" }
  | { type: "comma" }
  | { type: "colon" };

function tokenizeFormula(expr: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (ch === " " || ch === "\t") {
      i += 1;
      continue;
    }
    if ((ch >= "0" && ch <= "9") || ch === ".") {
      let end = i;
      let dots = 0;
      while (
        end < expr.length &&
        ((expr[end] >= "0" && expr[end] <= "9") || expr[end] === ".")
      ) {
        if (expr[end] === ".") dots += 1;
        end += 1;
      }
      if (dots > 1) return null;
      const val = Number(expr.slice(i, end));
      if (!Number.isFinite(val)) return null;
      tokens.push({ type: "number", value: val });
      i = end;
      continue;
    }
    if ((ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z")) {
      let end = i;
      while (
        end < expr.length &&
        ((expr[end] >= "A" && expr[end] <= "Z") ||
          (expr[end] >= "a" && expr[end] <= "z") ||
          (expr[end] >= "0" && expr[end] <= "9"))
      ) {
        end += 1;
      }
      tokens.push({ type: "ident", value: expr.slice(i, end).toUpperCase() });
      i = end;
      continue;
    }
    if (ch === "+" || ch === "-" || ch === "*" || ch === "/") {
      tokens.push({ type: "op", value: ch });
      i += 1;
      continue;
    }
    if (ch === "(" || ch === ")") {
      tokens.push({ type: "paren", value: ch });
      i += 1;
      continue;
    }
    if (ch === ",") {
      tokens.push({ type: "comma" });
      i += 1;
      continue;
    }
    if (ch === ":") {
      tokens.push({ type: "colon" });
      i += 1;
      continue;
    }
    return null;
  }
  return tokens;
}

const CELL_REF_RE = /^([A-E])([1-9][0-9]*)$/;

function createFormulaEvaluator(
  rowsByNum: Map<number, SpreadsheetRow>,
  edits: Record<string, string>,
) {
  const cache = new Map<string, EvalOutcome>();
  const visiting = new Set<string>();

  const getRaw = (col: SpreadsheetColKey, rowNum: number): string => {
    const key = `${col}${rowNum}`;
    if (Object.prototype.hasOwnProperty.call(edits, key)) {
      return edits[key];
    }
    const row = rowsByNum.get(rowNum);
    return row ? row[col] : "";
  };

  const evaluateCell = (col: SpreadsheetColKey, rowNum: number): EvalOutcome => {
    const key = `${col}${rowNum}`;
    const cached = cache.get(key);
    if (cached) return cached;

    if (visiting.has(key)) {
      return { kind: "error", num: 0, display: "#CYCLE!", isFormula: true };
    }

    const raw = getRaw(col, rowNum).trim();
    if (!raw.startsWith("=")) {
      const asNum = raw === "" ? NaN : Number(raw.replace(/,/g, ""));
      const outcome: EvalOutcome = Number.isFinite(asNum)
        ? { kind: "number", num: asNum, display: raw, isFormula: false }
        : { kind: "text", num: 0, display: raw, isFormula: false };
      cache.set(key, outcome);
      return outcome;
    }

    visiting.add(key);
    const expr = raw.slice(1).trim();
    const tokens = tokenizeFormula(expr);

    if (!tokens || tokens.length === 0) {
      visiting.delete(key);
      const err: EvalOutcome = { kind: "error", num: 0, display: "#ERR!", isFormula: true };
      cache.set(key, err);
      return err;
    }

    let pos = 0;
    let errorCode: string | null = null;

    const peek = (): Token | undefined => tokens[pos];
    const consume = (): Token | undefined => {
      const tok = tokens[pos];
      pos += 1;
      return tok;
    };

    const resolveCellNumeric = (ident: string): number => {
      const m = CELL_REF_RE.exec(ident);
      if (!m) {
        errorCode = "#REF!";
        return 0;
      }
      const refCol = m[1] as SpreadsheetColKey;
      const refRow = Number(m[2]);
      if (!rowsByNum.has(refRow)) {
        errorCode = "#REF!";
        return 0;
      }
      const res = evaluateCell(refCol, refRow);
      if (res.kind === "error") {
        errorCode = res.display;
        return 0;
      }
      return res.kind === "number" ? res.num : 0;
    };

    const collectRangeValues = (startIdent: string, endIdent: string): number[] => {
      const m1 = CELL_REF_RE.exec(startIdent);
      const m2 = CELL_REF_RE.exec(endIdent);
      if (!m1 || !m2) {
        errorCode = "#REF!";
        return [];
      }
      const c1 = COL_INDEX[m1[1] as SpreadsheetColKey];
      const c2 = COL_INDEX[m2[1] as SpreadsheetColKey];
      const r1 = Number(m1[2]);
      const r2 = Number(m2[2]);
      const minC = Math.min(c1, c2);
      const maxC = Math.max(c1, c2);
      const minR = Math.min(r1, r2);
      const maxR = Math.max(r1, r2);
      // Cap single range sweep defensively while allowing full dataset spans
      const vals: number[] = [];
      for (let r = minR; r <= maxR; r++) {
        if (!rowsByNum.has(r)) continue;
        for (let c = minC; c <= maxC; c++) {
          const colKey = COLUMNS[c].key;
          const res = evaluateCell(colKey, r);
          if (res.kind === "error") {
            errorCode = res.display;
            return [];
          }
          if (res.kind === "number") vals.push(res.num);
        }
      }
      return vals;
    };

    const parseExpression = (): number => {
      let left = parseTerm();
      while (!errorCode) {
        const tok = peek();
        if (tok && tok.type === "op" && (tok.value === "+" || tok.value === "-")) {
          consume();
          const right = parseTerm();
          left = tok.value === "+" ? left + right : left - right;
        } else {
          break;
        }
      }
      return left;
    };

    const parseTerm = (): number => {
      let left = parseUnary();
      while (!errorCode) {
        const tok = peek();
        if (tok && tok.type === "op" && (tok.value === "*" || tok.value === "/")) {
          consume();
          const right = parseUnary();
          if (tok.value === "/") {
            if (right === 0) {
              errorCode = "#DIV/0!";
              return 0;
            }
            left = left / right;
          } else {
            left = left * right;
          }
        } else {
          break;
        }
      }
      return left;
    };

    const parseUnary = (): number => {
      const tok = peek();
      if (tok && tok.type === "op" && (tok.value === "+" || tok.value === "-")) {
        consume();
        const val = parseUnary();
        return tok.value === "-" ? -val : val;
      }
      return parsePrimary();
    };

    const parsePrimary = (): number => {
      const tok = peek();
      if (!tok) {
        errorCode = "#ERR!";
        return 0;
      }
      if (tok.type === "number") {
        consume();
        return tok.value;
      }
      if (tok.type === "paren" && tok.value === "(") {
        consume();
        const val = parseExpression();
        const close = consume();
        if (!close || close.type !== "paren" || close.value !== ")") {
          errorCode = "#ERR!";
          return 0;
        }
        return val;
      }
      if (tok.type === "ident") {
        consume();
        const next = peek();
        // Function call: SUM(...), AVG(...), MIN(...), MAX(...), COUNT(...)
        if (next && next.type === "paren" && next.value === "(") {
          consume();
          const args: number[] = [];
          while (!errorCode) {
            const p = peek();
            if (!p) {
              errorCode = "#ERR!";
              return 0;
            }
            if (p.type === "paren" && p.value === ")") {
              consume();
              break;
            }
            // Check for range arg: A1:A5
            const nextAfter = tokens[pos + 1];
            const afterColon = tokens[pos + 2];
            if (
              p.type === "ident" &&
              nextAfter?.type === "colon" &&
              afterColon?.type === "ident"
            ) {
              consume();
              consume();
              consume();
              const rangeVals = collectRangeValues(p.value, afterColon.value);
              for (const v of rangeVals) args.push(v);
            } else {
              args.push(parseExpression());
            }
            const sep = peek();
            if (sep?.type === "comma") {
              consume();
            } else if (sep?.type === "paren" && sep.value === ")") {
              consume();
              break;
            } else {
              errorCode = "#ERR!";
              return 0;
            }
          }
          if (errorCode) return 0;
          const fn = tok.value;
          if (fn === "SUM") {
            return args.reduce((acc, v) => acc + v, 0);
          }
          if (fn === "AVG" || fn === "AVERAGE") {
            return args.length === 0
              ? 0
              : args.reduce((acc, v) => acc + v, 0) / args.length;
          }
          if (fn === "MIN") {
            return args.length === 0 ? 0 : Math.min(...args);
          }
          if (fn === "MAX") {
            return args.length === 0 ? 0 : Math.max(...args);
          }
          if (fn === "COUNT") {
            return args.length;
          }
          if (fn === "ROUND") {
            const val = args[0] ?? 0;
            const digits = Math.max(0, Math.min(6, Math.round(args[1] ?? 0)));
            const factor = 10 ** digits;
            return Math.round(val * factor) / factor;
          }
          errorCode = "#NAME?";
          return 0;
        }
        return resolveCellNumeric(tok.value);
      }
      errorCode = "#ERR!";
      return 0;
    };

    const resultVal = parseExpression();
    visiting.delete(key);

    if (errorCode || pos !== tokens.length || !Number.isFinite(resultVal)) {
      const err: EvalOutcome = {
        kind: "error",
        num: 0,
        display: errorCode ?? "#ERR!",
        isFormula: true,
      };
      cache.set(key, err);
      return err;
    }

    const ok: EvalOutcome = {
      kind: "number",
      num: resultVal,
      display: String(resultVal),
      isFormula: true,
    };
    cache.set(key, ok);
    return ok;
  };

  return { getRaw, evaluateCell };
}

function formatCellOutput(outcome: EvalOutcome, col: ColumnDef): string {
  if (outcome.kind === "error") return outcome.display;
  if (outcome.kind === "text") return outcome.display;
  if (col.format === "currency") {
    return outcome.num.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (col.format === "integer") {
    return Number.isInteger(outcome.num)
      ? outcome.num.toLocaleString("en-US")
      : outcome.num.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  return outcome.display;
}

function formatCompactMoney(val: number): string {
  if (Math.abs(val) >= 1_000_000) {
    return `$${(val / 1_000_000).toFixed(2)}M`;
  }
  if (Math.abs(val) >= 10_000) {
    return `$${(val / 1_000).toFixed(1)}k`;
  }
  return `$${val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ProSpreadsheetGrid({
  title = "Virtualized Formula Grid",
  rowCount = 2500,
  initialRows,
  edits,
  defaultEdits = {},
  onEditsChange,
  sort,
  defaultSort = null,
  onSortChange,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProSpreadsheetGridProps) {
  const { snappy, reduced } = useProMotion();

  const baseRows = useMemo(
    () => initialRows ?? generateDefaultRows(Math.max(0, rowCount)),
    [initialRows, rowCount],
  );

  const rowsByNum = useMemo(() => {
    const map = new Map<number, SpreadsheetRow>();
    for (const r of baseRows) map.set(r.rowNum, r);
    return map;
  }, [baseRows]);

  const [cellEdits, setCellEdits] = useControllable<Record<string, string>>(
    edits,
    defaultEdits,
    onEditsChange,
  );

  const [activeSort, setActiveSort] = useControllable<SpreadsheetSort | null>(
    sort,
    defaultSort,
    onSortChange,
  );

  const [undoStack, setUndoStack] = useState<HistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryEntry[]>([]);

  // Active cell tracked by visual row index & column index
  const [activePos, setActivePos] = useState<{ rowIdx: number; colIdx: number }>({
    rowIdx: 5,
    colIdx: 4,
  });

  // Inline editing state
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState<string>("");

  // Virtual viewport measurements
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const inlineInputRef = useRef<HTMLInputElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(224);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry && entry.contentRect.height > 0) {
        setViewportHeight(Math.round(entry.contentRect.height));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (editingKey && inlineInputRef.current) {
      inlineInputRef.current.focus();
      inlineInputRef.current.select();
    }
  }, [editingKey]);

  const evaluator = useMemo(
    () => createFormulaEvaluator(rowsByNum, cellEdits),
    [rowsByNum, cellEdits],
  );

  const sortedRows = useMemo(() => {
    if (!activeSort) return baseRows;
    const { col, direction } = activeSort;
    const colDef = COLUMNS[COL_INDEX[col]];
    const dir = direction === "asc" ? 1 : -1;
    const copy = [...baseRows];
    copy.sort((a, b) => {
      const ea = evaluator.evaluateCell(col, a.rowNum);
      const eb = evaluator.evaluateCell(col, b.rowNum);
      if (colDef.numeric && ea.kind === "number" && eb.kind === "number") {
        if (ea.num !== eb.num) return (ea.num - eb.num) * dir;
        return (a.rowNum - b.rowNum) * dir;
      }
      return ea.display.localeCompare(eb.display) * dir;
    });
    return copy;
  }, [baseRows, activeSort, evaluator]);

  // Live summary footer across ALL rows (updates immediately on every cell/formula edit)
  const summary = useMemo(() => {
    let totalUnits = 0;
    let totalRevenue = 0;
    let rateSum = 0;
    let rateCount = 0;
    let formulaCount = 0;

    for (const row of baseRows) {
      const cVal = evaluator.evaluateCell("C", row.rowNum);
      const dVal = evaluator.evaluateCell("D", row.rowNum);
      const eVal = evaluator.evaluateCell("E", row.rowNum);

      // Avoid double counting rollup row #6 if it holds a SUM formula over other rows
      const isRollupRow = cVal.isFormula && eVal.isFormula && row.rowNum === 6;
      if (!isRollupRow) {
        if (cVal.kind === "number") totalUnits += cVal.num;
        if (dVal.kind === "number") {
          rateSum += dVal.num;
          rateCount += 1;
        }
        if (eVal.kind === "number") totalRevenue += eVal.num;
      }
      if (cVal.isFormula || dVal.isFormula || eVal.isFormula) {
        formulaCount += 1;
      }
    }

    return {
      totalUnits,
      avgRate: rateCount > 0 ? rateSum / rateCount : 0,
      totalRevenue,
      formulaCount,
    };
  }, [baseRows, evaluator]);

  const safeRowIdx = Math.min(
    Math.max(0, activePos.rowIdx),
    Math.max(0, sortedRows.length - 1),
  );
  const safeColIdx = Math.min(Math.max(0, activePos.colIdx), COLUMNS.length - 1);
  const activeRow = sortedRows[safeRowIdx];
  const activeCol = COLUMNS[safeColIdx];
  const activeCellKey = activeRow ? `${activeCol.key}${activeRow.rowNum}` : "";
  const activeRaw = activeRow
    ? evaluator.getRaw(activeCol.key, activeRow.rowNum)
    : "";
  const activeEval = activeRow
    ? evaluator.evaluateCell(activeCol.key, activeRow.rowNum)
    : null;

  const commitCellEdit = useCallback(
    (cellKey: string, nextRaw: string) => {
      if (disabled || !cellKey) return;
      const m = CELL_REF_RE.exec(cellKey);
      if (!m) return;
      const col = m[1] as SpreadsheetColKey;
      const rowNum = Number(m[2]);
      const prevRaw = evaluator.getRaw(col, rowNum);
      if (prevRaw === nextRaw) {
        setEditingKey(null);
        return;
      }
      setCellEdits((prev) => ({ ...prev, [cellKey]: nextRaw }));
      setUndoStack((prev) => [...prev.slice(-49), { cellKey, prevRaw, nextRaw }]);
      setRedoStack([]);
      setEditingKey(null);
    },
    [disabled, evaluator, setCellEdits],
  );

  const handleUndo = useCallback(() => {
    if (disabled || undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, last]);
    setCellEdits((prev) => ({ ...prev, [last.cellKey]: last.prevRaw }));
    setEditingKey(null);
  }, [disabled, undoStack, setCellEdits]);

  const handleRedo = useCallback(() => {
    if (disabled || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, next]);
    setCellEdits((prev) => ({ ...prev, [next.cellKey]: next.nextRaw }));
    setEditingKey(null);
  }, [disabled, redoStack, setCellEdits]);

  const handleResetEdits = useCallback(() => {
    if (disabled) return;
    setCellEdits({});
    setUndoStack([]);
    setRedoStack([]);
    setEditingKey(null);
  }, [disabled, setCellEdits]);

  const ensureRowVisible = useCallback(
    (nextRowIdx: number) => {
      const el = scrollContainerRef.current;
      if (!el) return;
      const rowTop = nextRowIdx * ROW_HEIGHT;
      const rowBottom = rowTop + ROW_HEIGHT;
      const headerHeight = 32;
      const visibleTop = el.scrollTop;
      const visibleBottom = el.scrollTop + el.clientHeight - headerHeight;
      if (rowTop < visibleTop) {
        el.scrollTop = rowTop;
      } else if (rowBottom > visibleBottom) {
        el.scrollTop = Math.max(0, rowBottom - (el.clientHeight - headerHeight));
      }
    },
    [],
  );

  const moveSelection = useCallback(
    (dRow: number, dCol: number) => {
      const maxR = Math.max(0, sortedRows.length - 1);
      const nextR = Math.min(maxR, Math.max(0, safeRowIdx + dRow));
      const nextC = Math.min(COLUMNS.length - 1, Math.max(0, safeColIdx + dCol));
      setActivePos({ rowIdx: nextR, colIdx: nextC });
      ensureRowVisible(nextR);
    },
    [sortedRows.length, safeRowIdx, safeColIdx, ensureRowVisible],
  );

  const startEditingCell = useCallback(
    (rowIdx: number, colIdx: number, seedChar?: string) => {
      if (disabled) return;
      const row = sortedRows[rowIdx];
      if (!row) return;
      const col = COLUMNS[colIdx];
      const key = `${col.key}${row.rowNum}`;
      setActivePos({ rowIdx, colIdx });
      setEditingKey(key);
      setDraftValue(
        seedChar !== undefined ? seedChar : evaluator.getRaw(col.key, row.rowNum),
      );
    },
    [disabled, sortedRows, evaluator],
  );

  const handleGridKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (
        (mod && e.key.toLowerCase() === "y") ||
        (mod && e.shiftKey && e.key.toLowerCase() === "z")
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }

      // If inline input is active, let input handler manage typing
      if (editingKey) return;

      switch (e.key) {
        case "ArrowUp":
          e.preventDefault();
          moveSelection(-1, 0);
          break;
        case "ArrowDown":
          e.preventDefault();
          moveSelection(1, 0);
          break;
        case "ArrowLeft":
          e.preventDefault();
          moveSelection(0, -1);
          break;
        case "ArrowRight":
          e.preventDefault();
          moveSelection(0, 1);
          break;
        case "PageDown":
          e.preventDefault();
          moveSelection(10, 0);
          break;
        case "PageUp":
          e.preventDefault();
          moveSelection(-10, 0);
          break;
        case "Home":
          e.preventDefault();
          setActivePos({ rowIdx: e.ctrlKey ? 0 : safeRowIdx, colIdx: 0 });
          if (e.ctrlKey) ensureRowVisible(0);
          break;
        case "End":
          e.preventDefault();
          setActivePos({
            rowIdx: e.ctrlKey ? sortedRows.length - 1 : safeRowIdx,
            colIdx: COLUMNS.length - 1,
          });
          if (e.ctrlKey) ensureRowVisible(sortedRows.length - 1);
          break;
        case "Enter":
        case "F2":
          e.preventDefault();
          startEditingCell(safeRowIdx, safeColIdx);
          break;
        case "Tab":
          e.preventDefault();
          moveSelection(0, e.shiftKey ? -1 : 1);
          break;
        default:
          // Typing "=" or a digit/letter directly begins editing like Excel/Sheets
          if (
            !mod &&
            !e.altKey &&
            e.key.length === 1 &&
            /^[0-9a-zA-Z=.\-+]$/.test(e.key)
          ) {
            e.preventDefault();
            startEditingCell(safeRowIdx, safeColIdx, e.key);
          }
          break;
      }
    },
    [
      disabled,
      editingKey,
      handleUndo,
      handleRedo,
      moveSelection,
      safeRowIdx,
      safeColIdx,
      sortedRows.length,
      ensureRowVisible,
      startEditingCell,
    ],
  );

  const toggleSort = useCallback(
    (col: SpreadsheetColKey) => {
      if (disabled) return;
      setActiveSort((prev) => {
        if (!prev || prev.col !== col) return { col, direction: "asc" };
        if (prev.direction === "asc") return { col, direction: "desc" };
        return null;
      });
    },
    [disabled, setActiveSort],
  );

  const handleScroll = useCallback((e: UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  if (state !== "ready" || baseRows.length === 0) {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state === "ready" ? "empty" : state}
          title={
            state === "loading"
              ? "Hydrating virtualized ledger rows…"
              : state === "error"
                ? "Grid calculation engine failed"
                : "No ledger rows loaded"
          }
          detail={
            state === "error"
              ? "Could not attach formula dependency graph to the data sheet."
              : state === "empty"
                ? "Provide rows or increase rowCount to inspect the formula grid."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  // Virtual window math
  const totalHeight = sortedRows.length * ROW_HEIGHT;
  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const endIndex = Math.min(
    sortedRows.length - 1,
    Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT) + OVERSCAN,
  );
  const visibleCount = Math.max(0, endIndex - startIndex + 1);
  const visibleSlice = sortedRows.slice(startIndex, endIndex + 1);
  const editCount = Object.keys(cellEdits).length;
  const formulaBarValue = editingKey === activeCellKey ? draftValue : activeRaw;

  return (
    <ProShell
      className={`@container flex h-full max-w-full flex-col select-none ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Top Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
            <Table2 size={13} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </h3>
            <p className="truncate font-mono text-[10px] text-[var(--muted)]">
              {sortedRows.length.toLocaleString("en-US")} rows · {visibleCount} DOM mounted
              {activeSort ? ` · ${activeSort.col} ${activeSort.direction}` : ""}
            </p>
          </div>
        </div>

        {/* Undo / Redo / Reset Controls */}
        <div className="flex items-center gap-1">
          <motion.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.94 }}
            transition={snappy}
            disabled={disabled || undoStack.length === 0}
            onClick={handleUndo}
            aria-label={`Undo (${undoStack.length} available)`}
            title="Undo (Ctrl+Z)"
            className="inline-flex h-6 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-1.5 font-mono text-[10px] text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Undo2 size={11} aria-hidden="true" />
            <span className="hidden @[420px]:inline">Undo</span>
            {undoStack.length > 0 && (
              <span className="text-[9px] text-[var(--muted)]">{undoStack.length}</span>
            )}
          </motion.button>

          <motion.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.94 }}
            transition={snappy}
            disabled={disabled || redoStack.length === 0}
            onClick={handleRedo}
            aria-label={`Redo (${redoStack.length} available)`}
            title="Redo (Ctrl+Y)"
            className="inline-flex h-6 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-1.5 font-mono text-[10px] text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Redo2 size={11} aria-hidden="true" />
          </motion.button>

          {editCount > 0 && (
            <button
              type="button"
              disabled={disabled}
              onClick={handleResetEdits}
              aria-label="Reset cell edits"
              title="Reset all cell edits"
              className="inline-flex h-6 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px] font-medium text-[var(--muted)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
            >
              <RotateCcw size={10} aria-hidden="true" />
              <span className="hidden @[480px]:inline">Reset ({editCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Formula Bar */}
      <div className="flex shrink-0 items-center gap-1.5 border-b border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5">
        <span
          className="inline-flex h-6 min-w-[40px] shrink-0 items-center justify-center rounded-md border border-[var(--border-hi)] bg-[var(--surface-2)] px-1.5 font-mono text-[10.5px] font-semibold text-[var(--fg)]"
          title="Active cell coordinate"
        >
          {activeCellKey || "—"}
        </span>
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-[11px] italic ${
            formulaBarValue.trim().startsWith("=")
              ? "bg-[var(--accent-soft)] text-[var(--accent)]"
              : "text-[var(--muted)]"
          }`}
          aria-hidden="true"
        >
          <Calculator size={12} />
        </span>
        <input
          type="text"
          disabled={disabled || !activeCellKey}
          aria-label={`Formula bar for cell ${activeCellKey}`}
          value={formulaBarValue}
          placeholder="Enter value or formula like =SUM(C1:C5) or =120*4"
          onFocus={() => {
            if (activeCellKey && editingKey !== activeCellKey) {
              setEditingKey(activeCellKey);
              setDraftValue(activeRaw);
            }
          }}
          onChange={(e) => {
            if (!activeCellKey) return;
            if (editingKey !== activeCellKey) setEditingKey(activeCellKey);
            setDraftValue(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && activeCellKey) {
              e.preventDefault();
              commitCellEdit(activeCellKey, draftValue);
              moveSelection(1, 0);
            } else if (e.key === "Escape") {
              e.preventDefault();
              setEditingKey(null);
            }
          }}
          className="h-6 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface-2)]/60 px-2 font-mono text-[11px] text-[var(--fg)] placeholder:text-[var(--muted-2)] focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none disabled:cursor-not-allowed"
        />
        {editingKey === activeCellKey ? (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label="Commit edit"
              onClick={() => commitCellEdit(activeCellKey, draftValue)}
              className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--accent)] text-[var(--accent-fg)] transition hover:opacity-90"
            >
              <Check size={11} />
            </button>
            <button
              type="button"
              aria-label="Cancel edit"
              onClick={() => setEditingKey(null)}
              className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--fg)]"
            >
              <X size={11} />
            </button>
          </div>
        ) : (
          activeEval?.isFormula && (
            <span className="hidden shrink-0 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted)] @[440px]:inline-block">
              = {formatCellOutput(activeEval, activeCol)}
            </span>
          )
        )}
      </div>

      {/* Virtualized Grid Viewport */}
      <div
        ref={scrollContainerRef}
        role="grid"
        aria-label={title}
        aria-rowcount={sortedRows.length + 1}
        aria-colcount={COLUMNS.length + 1}
        tabIndex={disabled ? -1 : 0}
        onScroll={handleScroll}
        onKeyDown={handleGridKeyDown}
        className="relative min-h-[160px] flex-1 overflow-auto bg-[var(--surface)] focus:outline-none"
      >
        <div className="min-w-[492px]">
          {/* Sticky Column Header */}
          <div
            role="row"
            aria-rowindex={1}
            className="sticky top-0 z-20 grid h-8 border-b border-[var(--border-hi)] bg-[var(--surface-2)] text-[10.5px] font-semibold text-[var(--muted)]"
            style={{
              gridTemplateColumns:
                "44px minmax(118px, 1.6fr) minmax(82px, 0.95fr) minmax(74px, 0.85fr) minmax(78px, 0.85fr) minmax(96px, 1.05fr)",
            }}
          >
            <div
              role="columnheader"
              className="sticky left-0 z-30 flex items-center justify-center border-r border-[var(--border)] bg-[var(--surface-2)] font-mono text-[10px] text-[var(--muted-2)]"
            >
              #
            </div>
            {COLUMNS.map((col, idx) => {
              const isSorted = activeSort?.col === col.key;
              const isColFocused = safeColIdx === idx;
              return (
                <button
                  key={col.key}
                  type="button"
                  role="columnheader"
                  aria-sort={
                    isSorted
                      ? activeSort.direction === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                  disabled={disabled}
                  onClick={() => toggleSort(col.key)}
                  className={`flex items-center gap-1 border-r border-[var(--border)] px-2 text-left transition-colors last:border-r-0 hover:bg-[var(--surface-3)]/70 hover:text-[var(--fg)] disabled:cursor-not-allowed ${
                    col.align === "right" ? "justify-end" : "justify-between"
                  } ${isColFocused ? "bg-[var(--surface-3)]/45 text-[var(--fg)]" : ""}`}
                >
                  <span className="inline-flex min-w-0 items-center gap-1 truncate">
                    <span className="font-mono text-[9.5px] text-[var(--accent)]">
                      {col.key}
                    </span>
                    <span className="truncate">{col.label}</span>
                  </span>
                  <span className="shrink-0 text-[var(--muted-2)]" aria-hidden="true">
                    {isSorted ? (
                      activeSort.direction === "asc" ? (
                        <ArrowUp size={10} className="text-[var(--accent)]" />
                      ) : (
                        <ArrowDown size={10} className="text-[var(--accent)]" />
                      )
                    ) : (
                      <ArrowUpDown size={10} />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Virtual Spacer Container */}
          <div
            className="relative w-full"
            style={{ height: `${totalHeight}px` }}
          >
            {visibleSlice.map((row, offset) => {
              const visualIdx = startIndex + offset;
              const isRowActive = visualIdx === safeRowIdx;
              return (
                <div
                  key={row.rowNum}
                  role="row"
                  aria-rowindex={visualIdx + 2}
                  className={`absolute right-0 left-0 grid border-b border-[var(--border)] text-[11.5px] ${
                    isRowActive
                      ? "bg-[var(--accent-soft)]/25"
                      : visualIdx % 2 === 1
                        ? "bg-[var(--surface-2)]/28"
                        : "bg-[var(--surface)]"
                  }`}
                  style={{
                    height: `${ROW_HEIGHT}px`,
                    transform: `translate3d(0, ${visualIdx * ROW_HEIGHT}px, 0)`,
                    gridTemplateColumns:
                      "44px minmax(118px, 1.6fr) minmax(82px, 0.95fr) minmax(74px, 0.85fr) minmax(78px, 0.85fr) minmax(96px, 1.05fr)",
                  }}
                >
                  {/* Row Index Gutter */}
                  <div
                    role="rowheader"
                    className={`sticky left-0 z-10 flex items-center justify-center border-r border-[var(--border)] font-mono text-[10px] tabular-nums ${
                      isRowActive
                        ? "bg-[var(--surface-3)] font-semibold text-[var(--accent)]"
                        : "bg-[var(--surface-2)]/90 text-[var(--muted-2)]"
                    }`}
                  >
                    {row.rowNum}
                  </div>

                  {COLUMNS.map((col, colIdx) => {
                    const cellKey = `${col.key}${row.rowNum}`;
                    const isSelected = isRowActive && colIdx === safeColIdx;
                    const isEditing = editingKey === cellKey;
                    const outcome = evaluator.evaluateCell(col.key, row.rowNum);
                    const isEdited = Object.prototype.hasOwnProperty.call(
                      cellEdits,
                      cellKey,
                    );
                    const formatted = formatCellOutput(outcome, col);

                    return (
                      <div
                        key={cellKey}
                        role="gridcell"
                        aria-colindex={colIdx + 2}
                        aria-selected={isSelected}
                        onClick={() => {
                          if (disabled) return;
                          if (editingKey && editingKey !== cellKey) {
                            commitCellEdit(editingKey, draftValue);
                          }
                          setActivePos({ rowIdx: visualIdx, colIdx });
                        }}
                        onDoubleClick={() => startEditingCell(visualIdx, colIdx)}
                        className={`relative flex h-full items-center border-r border-[var(--border)] px-2 last:border-r-0 ${
                          col.align === "right" ? "justify-end" : "justify-start"
                        } ${
                          isSelected
                            ? "z-10 ring-1 ring-inset ring-[var(--accent)] bg-[var(--accent-soft)]/35"
                            : "hover:bg-[var(--surface-2)]/65"
                        }`}
                      >
                        {isEditing ? (
                          <input
                            ref={inlineInputRef}
                            type="text"
                            aria-label={`Edit cell ${cellKey}`}
                            value={draftValue}
                            onChange={(e) => setDraftValue(e.target.value)}
                            onBlur={() => commitCellEdit(cellKey, draftValue)}
                            onKeyDown={(e) => {
                              e.stopPropagation();
                              if (e.key === "Enter") {
                                e.preventDefault();
                                commitCellEdit(cellKey, draftValue);
                                moveSelection(1, 0);
                              } else if (e.key === "Tab") {
                                e.preventDefault();
                                commitCellEdit(cellKey, draftValue);
                                moveSelection(0, e.shiftKey ? -1 : 1);
                              } else if (e.key === "Escape") {
                                e.preventDefault();
                                setEditingKey(null);
                              }
                            }}
                            className={`h-6 w-full rounded bg-[var(--surface)] px-1 font-mono text-[11px] text-[var(--fg)] ring-1 ring-[var(--accent)] focus:outline-none ${
                              col.align === "right" ? "text-right" : "text-left"
                            }`}
                          />
                        ) : (
                          <span
                            className={`truncate ${
                              col.numeric ? "font-mono tabular-nums" : ""
                            } ${
                              outcome.kind === "error"
                                ? "font-semibold text-rose-500"
                                : outcome.isFormula
                                  ? "font-medium text-[var(--fg)]"
                                  : col.key === "B"
                                    ? "text-[var(--muted)]"
                                    : "text-[var(--fg-2)]"
                            }`}
                          >
                            {formatted}
                          </span>
                        )}

                        {/* Formula or Edited Corner Indicator */}
                        {!isEditing && (outcome.isFormula || isEdited) && (
                          <span
                            className={`pointer-events-none absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full ${
                              isEdited
                                ? "bg-emerald-500"
                                : "bg-[var(--accent)]/75"
                            }`}
                            title={
                              isEdited
                                ? "Edited cell"
                                : `Formula: ${evaluator.getRaw(col.key, row.rowNum)}`
                            }
                            aria-hidden="true"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Summary Footer */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/80 px-3 py-1.5 text-[10.5px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
          <span className="inline-flex items-center gap-1 text-[var(--muted)]">
            <Sigma size={10} className="text-[var(--accent)]" aria-hidden="true" />
            <span>Units</span>
            <strong className="font-semibold text-[var(--fg)]">
              {Math.round(summary.totalUnits).toLocaleString("en-US")}
            </strong>
          </span>
          <span className="hidden items-center gap-1 text-[var(--muted)] @[420px]:inline-flex">
            <span>Avg Rate</span>
            <strong className="font-semibold text-[var(--fg)]">
              ${summary.avgRate.toFixed(2)}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1 text-[var(--muted)]">
            <span>Total</span>
            <strong className="font-semibold text-[var(--accent)]">
              {formatCompactMoney(summary.totalRevenue)}
            </strong>
          </span>
        </div>

        <span className="hidden font-mono text-[9.5px] text-[var(--muted)] @[560px]:inline">
          Double-click or Enter to edit · Try =SUM(C1:C5) or =120*4 · Ctrl+Z
        </span>
      </div>
    </ProShell>
  );
}

export default ProSpreadsheetGrid;
