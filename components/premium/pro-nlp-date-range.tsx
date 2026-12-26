"use client";

import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  Sparkles,
  X,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export interface DateRangeValue {
  start: string;
  end: string;
}

export interface ParsedDateIntent {
  label: string;
  range: DateRangeValue;
  dayCount: number;
  kind: "relative" | "quarter" | "weekday" | "explicit";
}

export interface ProNlpDateRangeProps {
  value?: DateRangeValue;
  defaultValue?: DateRangeValue;
  onChange?: (range: DateRangeValue) => void;
  anchorDate?: string;
  query?: string;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  title?: string;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const DEFAULT_ANCHOR_DATE = "2026-12-26";

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const MONTH_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const WEEKDAYS_SHORT = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

const MONTH_LOOKUP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const WEEKDAY_LOOKUP: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

interface Ymd {
  year: number;
  month: number;
  day: number;
}

function parseIso(iso: string): Ymd {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return { year: 2026, month: 12, day: 26 };
  return {
    year: Number(m[1]),
    month: Math.min(12, Math.max(1, Number(m[2]))),
    day: Math.min(31, Math.max(1, Number(m[3]))),
  };
}

function toIso(ymd: Ymd): string {
  const y = String(ymd.year).padStart(4, "0");
  const m = String(ymd.month).padStart(2, "0");
  const d = String(ymd.day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function toUtcMs(iso: string): number {
  const { year, month, day } = parseIso(iso);
  return Date.UTC(year, month - 1, day);
}

function fromUtcMs(ms: number): string {
  const d = new Date(ms);
  return toIso({
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  });
}

function addDays(iso: string, delta: number): string {
  return fromUtcMs(toUtcMs(iso) + delta * 86_400_000);
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function dayOfWeek(iso: string): number {
  return new Date(toUtcMs(iso)).getUTCDay();
}

function countInclusiveDays(start: string, end: string): number {
  const diff = Math.round((toUtcMs(end) - toUtcMs(start)) / 86_400_000);
  return Math.max(1, Math.abs(diff) + 1);
}

function formatReadableDate(iso: string, includeYear = false): string {
  const { year, month, day } = parseIso(iso);
  const base = `${MONTH_SHORT[month - 1]} ${day}`;
  return includeYear ? `${base}, ${year}` : base;
}

function formatRangeHuman(range: DateRangeValue): string {
  const s = parseIso(range.start);
  const e = parseIso(range.end);
  if (range.start === range.end) {
    return formatReadableDate(range.start, true);
  }
  if (s.year !== e.year) {
    return `${formatReadableDate(range.start, true)} – ${formatReadableDate(range.end, true)}`;
  }
  return `${formatReadableDate(range.start)} – ${formatReadableDate(range.end)}, ${e.year}`;
}

function parseSingleTokenDate(
  token: string,
  anchorYear: number,
): string | null {
  const cleaned = token.trim().replace(/,/g, "");
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(cleaned);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month < 1 || month > 12) return null;
    const maxD = daysInMonth(year, month);
    if (day < 1 || day > maxD) return null;
    return toIso({ year, month, day });
  }

  const mdMatch = /^([a-z]+)\s+(\d{1,2})(?:\s+(\d{4}))?$/i.exec(cleaned);
  if (mdMatch) {
    const month = MONTH_LOOKUP[mdMatch[1].toLowerCase()];
    if (!month) return null;
    const day = Number(mdMatch[2]);
    const year = mdMatch[3] ? Number(mdMatch[3]) : anchorYear;
    const maxD = daysInMonth(year, month);
    if (day < 1 || day > maxD) return null;
    return toIso({ year, month, day });
  }

  return null;
}

export function parseNaturalDateRange(
  input: string,
  anchorIso: string = DEFAULT_ANCHOR_DATE,
): ParsedDateIntent | null {
  const raw = input.trim().toLowerCase().replace(/\s+/g, " ");
  if (!raw) return null;

  const anchor = parseIso(anchorIso);
  const makeIntent = (
    label: string,
    start: string,
    end: string,
    kind: ParsedDateIntent["kind"],
  ): ParsedDateIntent => {
    const orderedStart = start <= end ? start : end;
    const orderedEnd = start <= end ? end : start;
    return {
      label,
      range: { start: orderedStart, end: orderedEnd },
      dayCount: countInclusiveDays(orderedStart, orderedEnd),
      kind,
    };
  };

  if (raw === "today") {
    return makeIntent("Today", anchorIso, anchorIso, "relative");
  }
  if (raw === "yesterday") {
    const y = addDays(anchorIso, -1);
    return makeIntent("Yesterday", y, y, "relative");
  }
  if (raw === "tomorrow") {
    const t = addDays(anchorIso, 1);
    return makeIntent("Tomorrow", t, t, "relative");
  }

  const lastDays = /^(?:last|past)\s+(\d{1,3})\s*(?:d|day|days)$/.exec(raw);
  if (lastDays) {
    const n = Math.max(1, Math.min(366, Number(lastDays[1])));
    return makeIntent(
      `Last ${n} ${n === 1 ? "day" : "days"}`,
      addDays(anchorIso, -(n - 1)),
      anchorIso,
      "relative",
    );
  }

  const nextDays = /^next\s+(\d{1,3})\s*(?:d|day|days)$/.exec(raw);
  if (nextDays) {
    const n = Math.max(1, Math.min(366, Number(nextDays[1])));
    return makeIntent(
      `Next ${n} ${n === 1 ? "day" : "days"}`,
      anchorIso,
      addDays(anchorIso, n - 1),
      "relative",
    );
  }

  const lastWeeks = /^(?:last|past)\s+(\d{1,2})\s*(?:w|wk|week|weeks)$/.exec(
    raw,
  );
  if (lastWeeks) {
    const w = Math.max(1, Math.min(52, Number(lastWeeks[1])));
    const days = w * 7;
    return makeIntent(
      `Last ${w} ${w === 1 ? "week" : "weeks"}`,
      addDays(anchorIso, -(days - 1)),
      anchorIso,
      "relative",
    );
  }

  const nextWeeks = /^next\s+(\d{1,2})\s*(?:w|wk|week|weeks)$/.exec(raw);
  if (nextWeeks) {
    const w = Math.max(1, Math.min(52, Number(nextWeeks[1])));
    const days = w * 7;
    return makeIntent(
      `Next ${w} ${w === 1 ? "week" : "weeks"}`,
      anchorIso,
      addDays(anchorIso, days - 1),
      "relative",
    );
  }

  if (raw === "this week" || raw === "last week" || raw === "next week") {
    const dow = dayOfWeek(anchorIso);
    const mondayOffset = dow === 0 ? -6 : 1 - dow;
    const thisMonday = addDays(anchorIso, mondayOffset);
    const shift = raw === "last week" ? -7 : raw === "next week" ? 7 : 0;
    const start = addDays(thisMonday, shift);
    const end = addDays(start, 6);
    const label =
      raw === "last week"
        ? "Last week"
        : raw === "next week"
          ? "Next week"
          : "This week";
    return makeIntent(label, start, end, "relative");
  }

  if (raw === "this month" || raw === "last month" || raw === "next month") {
    let year = anchor.year;
    let month = anchor.month;
    if (raw === "last month") {
      month -= 1;
      if (month < 1) {
        month = 12;
        year -= 1;
      }
    } else if (raw === "next month") {
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
    const start = toIso({ year, month, day: 1 });
    const end = toIso({ year, month, day: daysInMonth(year, month) });
    return makeIntent(
      `${MONTH_LONG[month - 1]} ${year}`,
      start,
      end,
      "relative",
    );
  }

  if (raw === "ytd" || raw === "year to date") {
    return makeIntent(
      `YTD ${anchor.year}`,
      toIso({ year: anchor.year, month: 1, day: 1 }),
      anchorIso,
      "relative",
    );
  }

  if (raw === "this year") {
    return makeIntent(
      `Full year ${anchor.year}`,
      toIso({ year: anchor.year, month: 1, day: 1 }),
      toIso({ year: anchor.year, month: 12, day: 31 }),
      "relative",
    );
  }

  // "next mon for 5 days" / "fri for 3 days"
  const weekdayMatch =
    /^(?:(next|this)\s+)?([a-z]+)\s+for\s+(\d{1,2})\s*(?:d|day|days)$/.exec(raw);
  if (weekdayMatch) {
    const targetDow = WEEKDAY_LOOKUP[weekdayMatch[2]];
    if (targetDow !== undefined) {
      const duration = Math.max(1, Math.min(60, Number(weekdayMatch[3])));
      const currentDow = dayOfWeek(anchorIso);
      let delta = (targetDow - currentDow + 7) % 7;
      if (delta === 0) delta = 7;
      const start = addDays(anchorIso, delta);
      const end = addDays(start, duration - 1);
      const dayTitle =
        weekdayMatch[2].charAt(0).toUpperCase() + weekdayMatch[2].slice(1, 3);
      return makeIntent(
        `Next ${dayTitle} · ${duration}d`,
        start,
        end,
        "weekday",
      );
    }
  }

  // Quarters: "q1", "q4", "q2 2027", "2026 q4"
  const qMatch =
    /^(?:q([1-4])(?:\s+(\d{4}))?|(\d{4})\s+q([1-4]))$/.exec(raw);
  if (qMatch) {
    const qNum = Number(qMatch[1] ?? qMatch[4]);
    const year = Number(qMatch[2] ?? qMatch[3] ?? anchor.year);
    const startMonth = (qNum - 1) * 3 + 1;
    const endMonth = startMonth + 2;
    const start = toIso({ year, month: startMonth, day: 1 });
    const end = toIso({ year, month: endMonth, day: daysInMonth(year, endMonth) });
    return makeIntent(`Q${qNum} ${year}`, start, end, "quarter");
  }

  // Explicit range: "dec 10 to dec 22", "nov 20 - dec 5", "2026-12-01 to 2026-12-15"
  const rangeParts = raw.split(/\s+(?:to|through|thru|-|–)\s+/);
  if (rangeParts.length === 2) {
    const s = parseSingleTokenDate(rangeParts[0], anchor.year);
    let e = parseSingleTokenDate(rangeParts[1], anchor.year);
    if (s && e) {
      const hasExplicitYear = /\b\d{4}\b/.test(rangeParts[1]);
      if (!hasExplicitYear && e < s) {
        const sp = parseIso(s);
        const ep = parseIso(e);
        if (sp.month >= 10 && ep.month <= 3) {
          e = toIso({ year: ep.year + 1, month: ep.month, day: ep.day });
        }
      }
      return makeIntent("Custom range", s, e, "explicit");
    }
  }

  // Single explicit date: "dec 25"
  const single = parseSingleTokenDate(raw, anchor.year);
  if (single) {
    return makeIntent(formatReadableDate(single, true), single, single, "explicit");
  }

  return null;
}

interface PresetSpec {
  id: string;
  label: string;
  expression: string;
}

const QUICK_PRESETS: readonly PresetSpec[] = [
  { id: "7d", label: "7D", expression: "last 7 days" },
  { id: "14d", label: "14D", expression: "last 14 days" },
  { id: "30d", label: "30D", expression: "last 30 days" },
  { id: "q4", label: "Q4", expression: "q4" },
];

const EXAMPLE_PHRASES = [
  "next 7 days",
  "next mon for 5 days",
  "dec 10 to dec 22",
  "q1",
] as const;

export function ProNlpDateRange({
  value,
  defaultValue,
  onChange,
  anchorDate = DEFAULT_ANCHOR_DATE,
  query,
  defaultQuery = "last 14 days",
  onQueryChange,
  title = "Natural-Language Date Range",
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProNlpDateRangeProps) {
  const uid = useId();
  const { snappy, reduced } = useProMotion();

  const fallbackDefaultRange = useMemo<DateRangeValue>(() => {
    if (defaultValue) return defaultValue;
    return {
      start: addDays(anchorDate, -13),
      end: anchorDate,
    };
  }, [anchorDate, defaultValue]);

  const [range, setRange] = useControllable<DateRangeValue>(
    value,
    fallbackDefaultRange,
    onChange,
  );
  const [nlpInput, setNlpInput] = useControllable<string>(
    query,
    defaultQuery,
    onQueryChange,
  );

  const anchorParts = useMemo(() => parseIso(anchorDate), [anchorDate]);
  const [viewYear, setViewYear] = useState(anchorParts.year);
  const [viewMonth, setViewMonth] = useState(anchorParts.month);
  const [draftStart, setDraftStart] = useState<string | null>(null);
  const [hoverIso, setHoverIso] = useState<string | null>(null);

  const dayButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const parsedIntent = useMemo(
    () => parseNaturalDateRange(nlpInput, anchorDate),
    [nlpInput, anchorDate],
  );

  const activePresetId = useMemo(() => {
    for (const preset of QUICK_PRESETS) {
      const intent = parseNaturalDateRange(preset.expression, anchorDate);
      if (
        intent &&
        intent.range.start === range.start &&
        intent.range.end === range.end
      ) {
        return preset.id;
      }
    }
    return null;
  }, [anchorDate, range.end, range.start]);

  const navigateToIso = useCallback((iso: string) => {
    const p = parseIso(iso);
    setViewYear(p.year);
    setViewMonth(p.month);
  }, []);

  const applyExpression = useCallback(
    (expression: string) => {
      if (disabled) return;
      setNlpInput(expression);
      setDraftStart(null);
      const parsed = parseNaturalDateRange(expression, anchorDate);
      if (parsed) {
        setRange(parsed.range);
        navigateToIso(parsed.range.start);
      }
    },
    [anchorDate, disabled, navigateToIso, setNlpInput, setRange],
  );

  const handleInputChange = useCallback(
    (nextText: string) => {
      if (disabled) return;
      setNlpInput(nextText);
      const parsed = parseNaturalDateRange(nextText, anchorDate);
      if (parsed) {
        setDraftStart(null);
        setRange(parsed.range);
        navigateToIso(parsed.range.start);
      }
    },
    [anchorDate, disabled, navigateToIso, setNlpInput, setRange],
  );

  const stepMonth = useCallback((delta: -1 | 1) => {
    setViewMonth((prevMonth) => {
      const next = prevMonth + delta;
      if (next < 1) {
        setViewYear((y) => y - 1);
        return 12;
      }
      if (next > 12) {
        setViewYear((y) => y + 1);
        return 1;
      }
      return next;
    });
  }, []);

  const handleDayClick = useCallback(
    (iso: string) => {
      if (disabled) return;
      if (!draftStart) {
        setDraftStart(iso);
        setHoverIso(iso);
      } else {
        const nextStart = draftStart <= iso ? draftStart : iso;
        const nextEnd = draftStart <= iso ? iso : draftStart;
        setRange({ start: nextStart, end: nextEnd });
        setDraftStart(null);
        setHoverIso(null);
        const label =
          nextStart === nextEnd
            ? formatReadableDate(nextStart).toLowerCase()
            : `${formatReadableDate(nextStart).toLowerCase()} to ${formatReadableDate(nextEnd).toLowerCase()}`;
        setNlpInput(label);
      }
    },
    [disabled, draftStart, setNlpInput, setRange],
  );

  const handleCalendarKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, iso: string) => {
      if (disabled) return;
      let delta = 0;
      if (e.key === "ArrowRight") delta = 1;
      else if (e.key === "ArrowLeft") delta = -1;
      else if (e.key === "ArrowDown") delta = 7;
      else if (e.key === "ArrowUp") delta = -7;
      else if (e.key === "Escape" && draftStart) {
        e.preventDefault();
        setDraftStart(null);
        setHoverIso(null);
        return;
      }

      if (delta !== 0) {
        e.preventDefault();
        const nextIso = addDays(iso, delta);
        const nextParts = parseIso(nextIso);
        if (nextParts.year !== viewYear || nextParts.month !== viewMonth) {
          setViewYear(nextParts.year);
          setViewMonth(nextParts.month);
        }
        if (draftStart) setHoverIso(nextIso);
        requestAnimationFrame(() => {
          dayButtonRefs.current.get(nextIso)?.focus();
        });
      }
    },
    [disabled, draftStart, viewMonth, viewYear],
  );

  const calendarCells = useMemo(() => {
    const firstIso = toIso({ year: viewYear, month: viewMonth, day: 1 });
    const leadingBlanks = dayOfWeek(firstIso);
    const totalDays = daysInMonth(viewYear, viewMonth);
    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];

    for (let i = leadingBlanks - 1; i >= 0; i--) {
      const iso = addDays(firstIso, -(i + 1));
      cells.push({ iso, day: parseIso(iso).day, inMonth: false });
    }
    for (let d = 1; d <= totalDays; d++) {
      cells.push({
        iso: toIso({ year: viewYear, month: viewMonth, day: d }),
        day: d,
        inMonth: true,
      });
    }
    while (cells.length < 42) {
      const lastIso = cells[cells.length - 1].iso;
      const iso = addDays(lastIso, 1);
      cells.push({ iso, day: parseIso(iso).day, inMonth: false });
    }
    return cells;
  }, [viewMonth, viewYear]);

  // Effective highlight range (draft preview when selecting end date, else committed range)
  const previewRange = useMemo<DateRangeValue>(() => {
    if (draftStart) {
      const target = hoverIso ?? draftStart;
      return draftStart <= target
        ? { start: draftStart, end: target }
        : { start: target, end: draftStart };
    }
    return range;
  }, [draftStart, hoverIso, range]);

  const selectedDayCount = useMemo(
    () => countInclusiveDays(previewRange.start, previewRange.end),
    [previewRange.end, previewRange.start],
  );

  if (state !== "ready") {
    return (
      <ProShell className={className}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Loading natural-language calendar"
              : state === "empty"
                ? "No date range selected"
                : "Date parser unavailable"
          }
          detail={
            state === "empty"
              ? "Type a phrase like “last 14 days” or pick dates from the grid."
              : state === "error"
                ? "Calendar anchor failed to initialize."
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
            <Calendar size={13} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </p>
            <p className="truncate font-mono text-[10px] text-[var(--muted)]">
              Anchor {formatReadableDate(anchorDate, true)}
            </p>
          </div>
        </div>

        {/* Quick Preset Pills */}
        <div
          role="group"
          aria-label="Quick date presets"
          className="flex items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5"
        >
          {QUICK_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyExpression(preset.expression)}
                className={`relative rounded-md px-2 py-0.5 text-[10.5px] font-semibold transition ${
                  isActive
                    ? "text-[var(--accent-fg)]"
                    : "text-[var(--muted)] hover:text-[var(--fg)]"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={`${uid}-preset-pill`}
                    transition={snappy}
                    className="absolute inset-0 rounded-md bg-[var(--accent)]"
                  />
                )}
                <span className="relative z-10">{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Natural-Language Input + Intent / Hint Banner */}
      <div className="space-y-2 border-b border-[var(--border)] bg-[var(--surface)] px-3.5 py-3">
        <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 transition focus-within:border-[var(--accent)]">
          <Sparkles size={13} className="shrink-0 text-[var(--accent)]" />
          <input
            type="text"
            value={nlpInput}
            onChange={(e) => handleInputChange(e.target.value)}
            disabled={disabled}
            placeholder='Try "last 14 days", "next mon for 5 days", "q1"...'
            aria-label="Natural language date expression"
            className="min-w-0 flex-1 bg-transparent text-[12px] font-medium text-[var(--fg)] placeholder:text-[var(--muted)] focus:outline-none"
          />
          {nlpInput && (
            <button
              type="button"
              onClick={() => setNlpInput("")}
              aria-label="Clear expression"
              className="rounded p-0.5 text-[var(--muted)] hover:text-[var(--fg)]"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Parsed Intent Chip OR Friendly Syntax Hint */}
        <AnimatePresence mode="wait" initial={false}>
          {parsedIntent ? (
            <motion.div
              key={`intent-${parsedIntent.range.start}-${parsedIntent.range.end}`}
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: -3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: 3 }}
              transition={snappy}
              className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-[var(--accent)]/25 bg-[var(--accent-soft)]/60 px-2.5 py-1.5 text-[11px]"
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="rounded bg-[var(--accent)] px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[var(--accent-fg)]">
                  Parsed
                </span>
                <span className="truncate font-semibold text-[var(--fg)]">
                  {parsedIntent.label}
                </span>
              </div>
              <span className="shrink-0 font-mono text-[10.5px] text-[var(--fg-2)]">
                {formatRangeHuman(parsedIntent.range)} · {parsedIntent.dayCount}d
              </span>
            </motion.div>
          ) : nlpInput.trim().length > 0 ? (
            <motion.div
              key="syntax-hint"
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: -3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={snappy}
              className="flex items-start gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-[10.5px] text-[var(--muted)]"
            >
              <Info size={12} className="mt-0.5 shrink-0 text-[var(--accent)]" />
              <span>
                Try{" "}
                <code className="font-mono text-[var(--fg-2)]">
                  &ldquo;last 14 days&rdquo;
                </code>
                ,{" "}
                <code className="font-mono text-[var(--fg-2)]">
                  &ldquo;next mon for 5 days&rdquo;
                </code>
                ,{" "}
                <code className="font-mono text-[var(--fg-2)]">
                  &ldquo;q1&rdquo;
                </code>
                , or{" "}
                <code className="font-mono text-[var(--fg-2)]">
                  &ldquo;dec 10 to dec 22&rdquo;
                </code>
              </span>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Clickable Example Phrases */}
        <div className="flex flex-wrap items-center gap-1">
          {EXAMPLE_PHRASES.map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => applyExpression(phrase)}
              className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[10px] text-[var(--muted)] transition hover:border-[var(--accent)]/50 hover:text-[var(--fg)]"
            >
              {phrase}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Calendar Grid */}
      <div className="p-3.5">
        {/* Month Nav Row */}
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => stepMonth(-1)}
            aria-label="Previous month"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
          >
            <ChevronLeft size={14} />
          </button>

          <div className="flex items-center gap-2">
            <span className="text-[12.5px] font-semibold tracking-tight text-[var(--fg)]">
              {MONTH_LONG[viewMonth - 1]} {viewYear}
            </span>
            {(viewYear !== anchorParts.year ||
              viewMonth !== anchorParts.month) && (
              <button
                type="button"
                onClick={() => navigateToIso(anchorDate)}
                className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent)] transition hover:border-[var(--accent)]"
              >
                Anchor
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => stepMonth(1)}
            aria-label="Next month"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
          >
            <ChevronRight size={14} />
          </button>
        </div>

        {/* Weekday Headers */}
        <div
          aria-hidden="true"
          className="mb-1 grid grid-cols-7 text-center text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]"
        >
          {WEEKDAYS_SHORT.map((day) => (
            <span key={day} className="py-1">
              {day}
            </span>
          ))}
        </div>

        {/* 6x7 Day Cells */}
        <div
          role="grid"
          aria-label={`${MONTH_LONG[viewMonth - 1]} ${viewYear}`}
          onMouseLeave={() => {
            if (draftStart) setHoverIso(null);
          }}
          className="grid grid-cols-7 gap-y-0.5"
        >
          {calendarCells.map((cell) => {
            const isStart = cell.iso === previewRange.start;
            const isEnd = cell.iso === previewRange.end;
            const isSingle = isStart && isEnd;
            const isInRange =
              cell.iso > previewRange.start && cell.iso < previewRange.end;
            const isAnchor = cell.iso === anchorDate;
            const isPreviewDraft = Boolean(draftStart);

            return (
              <div
                key={cell.iso}
                className={`relative flex items-center justify-center ${
                  isInRange
                    ? isPreviewDraft
                      ? "bg-[var(--accent-soft)]/70"
                      : "bg-[var(--accent-soft)]"
                    : isStart && !isSingle
                      ? "rounded-l-lg bg-[var(--accent-soft)]"
                      : isEnd && !isSingle
                        ? "rounded-r-lg bg-[var(--accent-soft)]"
                        : ""
                }`}
              >
                <button
                  ref={(el) => {
                    if (el) dayButtonRefs.current.set(cell.iso, el);
                    else dayButtonRefs.current.delete(cell.iso);
                  }}
                  type="button"
                  onClick={() => handleDayClick(cell.iso)}
                  onMouseEnter={() => {
                    if (draftStart) setHoverIso(cell.iso);
                  }}
                  onFocus={() => {
                    if (draftStart) setHoverIso(cell.iso);
                  }}
                  onKeyDown={(e) => handleCalendarKeyDown(e, cell.iso)}
                  aria-label={`${formatReadableDate(cell.iso, true)}${
                    isAnchor ? " (anchor date)" : ""
                  }${isStart ? ", range start" : ""}${isEnd ? ", range end" : ""}`}
                  aria-pressed={isStart || isEnd || isInRange}
                  className={`relative flex h-8 w-full items-center justify-center rounded-lg font-mono text-[11.5px] transition ${
                    isStart || isEnd
                      ? "bg-[var(--accent)] font-semibold text-[var(--accent-fg)] shadow-sm"
                      : isInRange
                        ? "font-medium text-[var(--fg)] hover:bg-[var(--accent)]/20"
                        : cell.inMonth
                          ? "text-[var(--fg-2)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
                          : "text-[var(--muted-2)] hover:bg-[var(--surface-2)]"
                  }`}
                >
                  <span>{cell.day}</span>
                  {isAnchor && (
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-1 h-1 w-1 rounded-full ${
                        isStart || isEnd
                          ? "bg-[var(--accent-fg)]"
                          : "bg-[var(--accent)]"
                      }`}
                    />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Range Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/60 px-3.5 py-2.5 text-[11px]">
        <div className="flex min-w-0 items-center gap-1.5">
          <Clock size={12} className="shrink-0 text-[var(--accent)]" />
          <span className="truncate font-medium text-[var(--fg)]">
            {draftStart
              ? `Pick end date from ${formatReadableDate(draftStart)}`
              : formatRangeHuman(range)}
          </span>
        </div>
        <span className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--fg-2)]">
          {selectedDayCount} {selectedDayCount === 1 ? "day" : "days"}
        </span>
      </div>
    </ProShell>
  );
}

export default ProNlpDateRange;
