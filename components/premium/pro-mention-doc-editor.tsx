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
  AtSign,
  Bold,
  Check,
  Code,
  Copy,
  FileCode,
  FileText,
  Hash,
  Italic,
  Quote,
  Slash,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export interface MentionItem {
  id: string;
  trigger: "@" | "#";
  handle: string;
  label: string;
  meta: string;
  accent: string;
}

export interface SlashAction {
  id: string;
  trigger: string;
  label: string;
  description: string;
  snippet: string;
}

export interface ProMentionDocEditorProps {
  value?: string;
  defaultValue?: string;
  onChange?: (
    next: string,
    meta: { words: number; mentions: string[]; issues: string[] },
  ) => void;
  people?: readonly MentionItem[];
  issues?: readonly MentionItem[];
  slashActions?: readonly SlashAction[];
  placeholder?: string;
  title?: string;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const DEFAULT_PEOPLE: readonly MentionItem[] = [
  {
    id: "p-maya",
    trigger: "@",
    handle: "@maya",
    label: "Maya Lin",
    meta: "Design Systems",
    accent: "#f75001",
  },
  {
    id: "p-devon",
    trigger: "@",
    handle: "@devon",
    label: "Devon Brooks",
    meta: "Staff Frontend",
    accent: "#3b82f6",
  },
  {
    id: "p-priya",
    trigger: "@",
    handle: "@priya",
    label: "Priya Nair",
    meta: "AI Runtime",
    accent: "#10b981",
  },
  {
    id: "p-alex",
    trigger: "@",
    handle: "@alex",
    label: "Alex Rivera",
    meta: "Infra & Edge",
    accent: "#a855f7",
  },
];

const DEFAULT_ISSUES: readonly MentionItem[] = [
  {
    id: "i-eng-402",
    trigger: "#",
    handle: "#ENG-402",
    label: "Streaming parser latency",
    meta: "In Progress",
    accent: "#38bdf8",
  },
  {
    id: "i-des-118",
    trigger: "#",
    handle: "#DES-118",
    label: "Contrast tokens audit",
    meta: "Review",
    accent: "#f59e0b",
  },
  {
    id: "i-eng-419",
    trigger: "#",
    handle: "#ENG-419",
    label: "Chunked upload retry backoff",
    meta: "Queued",
    accent: "#10b981",
  },
  {
    id: "i-inf-087",
    trigger: "#",
    handle: "#INF-087",
    label: "Edge cache key invalidation",
    meta: "High",
    accent: "#ef4444",
  },
];

const DEFAULT_SLASH_ACTIONS: readonly SlashAction[] = [
  {
    id: "s-heading",
    trigger: "/heading",
    label: "Section Heading",
    description: "Insert a structured ## section title",
    snippet: "## Release Checklist",
  },
  {
    id: "s-quote",
    trigger: "/callout",
    label: "Callout Quote",
    description: "Highlight an architectural note or decision",
    snippet: "> Note: Verify WCAG AA contrast before shipping.",
  },
  {
    id: "s-code",
    trigger: "/snippet",
    label: "Inline Code Token",
    description: "Insert a monospace code reference",
    snippet: "`PRO_SPRING`",
  },
  {
    id: "s-action",
    trigger: "/handoff",
    label: "Review Handoff",
    description: "Insert pre-tagged sign-off line",
    snippet: "Ready for sign-off from @maya on #DES-118.",
  },
];

const DEFAULT_DOCUMENT = `Syncing with @maya and @devon on **zero-jank spring tokens** for #DES-118 before cutting \`v4.2\`.
> Priority: Keep *keyboard focus rings* and #ENG-402 streaming guards deterministic across light & dark themes.`;

type MenuTrigger = "@" | "#" | "/";

interface ActiveTriggerState {
  trigger: MenuTrigger;
  query: string;
  node: Text;
  startOffset: number;
  endOffset: number;
}

type UnifiedMenuOption =
  | { kind: "mention"; item: MentionItem }
  | { kind: "slash"; action: SlashAction };

function createChipElement(
  token: string,
  trigger: "@" | "#",
  accent: string,
): HTMLSpanElement {
  const span = document.createElement("span");
  span.contentEditable = "false";
  span.dataset.mentionToken = token;
  span.dataset.mentionTrigger = trigger;
  span.className =
    "mx-0.5 inline-flex items-center rounded-md border px-1.5 py-0.5 align-baseline font-mono text-[11px] font-semibold leading-none select-none";
  span.style.background = `color-mix(in srgb, ${accent} 14%, transparent)`;
  span.style.borderColor = `color-mix(in srgb, ${accent} 38%, transparent)`;
  span.style.color = `color-mix(in srgb, ${accent} 78%, var(--fg))`;
  span.textContent = token;
  return span;
}

function appendInlineNodes(
  parent: HTMLElement,
  text: string,
  accentLookup: Map<string, { trigger: "@" | "#"; accent: string }>,
) {
  const tokenRegex =
    /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|@[a-zA-Z0-9_-]+|#[A-Z]{2,6}-\d+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parent.appendChild(
        document.createTextNode(text.slice(lastIndex, match.index)),
      );
    }

    const tok = match[0];
    if (tok.startsWith("**") && tok.endsWith("**")) {
      const strong = document.createElement("strong");
      strong.className = "font-semibold text-[var(--fg)]";
      strong.textContent = tok.slice(2, -2);
      parent.appendChild(strong);
    } else if (tok.startsWith("*") && tok.endsWith("*")) {
      const em = document.createElement("em");
      em.className = "italic text-[var(--fg)]";
      em.textContent = tok.slice(1, -1);
      parent.appendChild(em);
    } else if (tok.startsWith("`") && tok.endsWith("`")) {
      const code = document.createElement("code");
      code.className =
        "rounded border border-[var(--border)] bg-[var(--surface-3)] px-1 py-0.5 font-mono text-[11px] text-[var(--fg)]";
      code.textContent = tok.slice(1, -1);
      parent.appendChild(code);
    } else if (tok.startsWith("@") || tok.startsWith("#")) {
      const trigger: "@" | "#" = tok.startsWith("@") ? "@" : "#";
      const found = accentLookup.get(tok.toLowerCase());
      const accent = found?.accent ?? (trigger === "@" ? "#f75001" : "#38bdf8");
      parent.appendChild(createChipElement(tok, trigger, accent));
    }

    lastIndex = match.index + tok.length;
  }

  if (lastIndex < text.length) {
    parent.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
}

function populateEditorDom(
  container: HTMLElement,
  markdown: string,
  accentLookup: Map<string, { trigger: "@" | "#"; accent: string }>,
) {
  container.replaceChildren();
  const lines = markdown.split("\n");
  for (const rawLine of lines) {
    if (rawLine.startsWith("> ")) {
      const bq = document.createElement("blockquote");
      bq.dataset.blockKind = "quote";
      bq.className =
        "my-1.5 border-l-2 border-[var(--accent)] bg-[var(--surface-3)]/55 pl-2.5 pr-2 py-1 rounded-r-md text-[var(--fg-2)]";
      appendInlineNodes(bq, rawLine.slice(2), accentLookup);
      if (bq.childNodes.length === 0) {
        bq.appendChild(document.createElement("br"));
      }
      container.appendChild(bq);
    } else if (rawLine.startsWith("## ")) {
      const h3 = document.createElement("h3");
      h3.dataset.blockKind = "heading";
      h3.className =
        "mt-1.5 mb-1 text-[13px] font-bold tracking-tight text-[var(--fg)]";
      appendInlineNodes(h3, rawLine.slice(3), accentLookup);
      if (h3.childNodes.length === 0) {
        h3.appendChild(document.createElement("br"));
      }
      container.appendChild(h3);
    } else {
      const lineDiv = document.createElement("div");
      lineDiv.className = "min-h-[1.45em]";
      appendInlineNodes(lineDiv, rawLine, accentLookup);
      if (lineDiv.childNodes.length === 0) {
        lineDiv.appendChild(document.createElement("br"));
      }
      container.appendChild(lineDiv);
    }
  }
}

function serializeInline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? "").replace(/\u00a0/g, " ");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const el = node as HTMLElement;
  if (el.dataset.mentionToken) {
    return el.dataset.mentionToken;
  }
  const tag = el.tagName.toLowerCase();
  if (tag === "br") return "";
  const inner = Array.from(el.childNodes).map(serializeInline).join("");
  if (tag === "strong" || tag === "b") return inner ? `**${inner}**` : "";
  if (tag === "em" || tag === "i") return inner ? `*${inner}*` : "";
  if (tag === "code") return inner ? `\`${inner}\`` : "";
  return inner;
}

function serializeDomToMarkdown(root: HTMLElement): string {
  const blocks: string[] = [];
  let looseBuffer = "";

  const flushLoose = () => {
    if (looseBuffer.length > 0) {
      blocks.push(looseBuffer);
      looseBuffer = "";
    }
  };

  for (const child of Array.from(root.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      looseBuffer += (child.textContent ?? "").replace(/\u00a0/g, " ");
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const el = child as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (tag === "blockquote" || el.dataset.blockKind === "quote") {
      flushLoose();
      const inner = Array.from(el.childNodes).map(serializeInline).join("").trim();
      blocks.push(`> ${inner}`);
    } else if (tag === "h3" || tag === "h2" || el.dataset.blockKind === "heading") {
      flushLoose();
      const inner = Array.from(el.childNodes).map(serializeInline).join("").trim();
      blocks.push(`## ${inner}`);
    } else if (tag === "div" || tag === "p") {
      flushLoose();
      const inner = Array.from(el.childNodes).map(serializeInline).join("");
      blocks.push(inner);
    } else if (tag === "br") {
      flushLoose();
      blocks.push("");
    } else {
      looseBuffer += serializeInline(el);
    }
  }
  flushLoose();
  return blocks.join("\n").replace(/\n{3,}/g, "\n\n");
}

function computeDocStats(markdown: string) {
  const plain = markdown
    .replace(/^>\s?/gm, "")
    .replace(/^##\s?/gm, "")
    .replace(/[*`]/g, "")
    .trim();
  const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  const mentions = Array.from(
    new Set(markdown.match(/@[a-zA-Z0-9_-]+/g) ?? []),
  );
  const issues = Array.from(
    new Set(markdown.match(/#[A-Z]{2,6}-\d+/g) ?? []),
  );
  return { words, mentions, issues };
}

function detectCaretTrigger(root: HTMLElement): ActiveTriggerState | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.startContainer)) return null;
  if (range.startContainer.nodeType !== Node.TEXT_NODE) return null;

  const textNode = range.startContainer as Text;
  const before = (textNode.textContent ?? "").slice(0, range.startOffset);
  const match = /(?:^|\s)([@#/])([a-zA-Z0-9_-]*)$/.exec(before);
  if (!match) return null;

  const trigger = match[1] as MenuTrigger;
  const query = match[2];
  const tokenLength = 1 + query.length;
  return {
    trigger,
    query,
    node: textNode,
    startOffset: range.startOffset - tokenLength,
    endOffset: range.startOffset,
  };
}

export function ProMentionDocEditor({
  value,
  defaultValue = DEFAULT_DOCUMENT,
  onChange,
  people = DEFAULT_PEOPLE,
  issues = DEFAULT_ISSUES,
  slashActions = DEFAULT_SLASH_ACTIONS,
  placeholder = "Write notes… type @ for people, # for issues, or / for commands",
  title = "Mention & Slash Doc Editor",
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProMentionDocEditorProps) {
  const uid = useId();
  const { snappy, reduced } = useProMotion();

  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const handleControllableChange = useCallback((next: string) => {
    onChangeRef.current?.(next, computeDocStats(next));
  }, []);

  const [docValue, setDocValue] = useControllable<string>(
    value,
    defaultValue,
    handleControllableChange,
  );
  const [viewMode, setViewMode] = useState<"rich" | "markdown">("rich");
  const [triggerState, setTriggerState] = useState<ActiveTriggerState | null>(
    null,
  );
  const [activeMenuIndex, setActiveMenuIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastDomMarkdownRef = useRef<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const accentLookup = useMemo(() => {
    const map = new Map<string, { trigger: "@" | "#"; accent: string }>();
    for (const p of people) {
      map.set(p.handle.toLowerCase(), { trigger: "@", accent: p.accent });
    }
    for (const i of issues) {
      map.set(i.handle.toLowerCase(), { trigger: "#", accent: i.accent });
    }
    return map;
  }, [issues, people]);

  // Hydrate and sync Rich contentEditable DOM whenever entering rich view or external value changes
  useEffect(() => {
    if (viewMode !== "rich" || state !== "ready") return;
    const el = editorRef.current;
    if (!el) return;
    if (lastDomMarkdownRef.current === docValue && el.childNodes.length > 0) {
      return;
    }
    populateEditorDom(el, docValue, accentLookup);
    lastDomMarkdownRef.current = docValue;
  }, [accentLookup, docValue, state, viewMode]);

  const stats = useMemo(() => computeDocStats(docValue), [docValue]);

  const menuOptions = useMemo<UnifiedMenuOption[]>(() => {
    if (!triggerState) return [];
    const q = triggerState.query.trim().toLowerCase();
    if (triggerState.trigger === "@") {
      return people
        .filter(
          (p) =>
            !q ||
            p.handle.toLowerCase().includes(q) ||
            p.label.toLowerCase().includes(q) ||
            p.meta.toLowerCase().includes(q),
        )
        .map((item) => ({ kind: "mention" as const, item }));
    }
    if (triggerState.trigger === "#") {
      return issues
        .filter(
          (i) =>
            !q ||
            i.handle.toLowerCase().includes(q) ||
            i.label.toLowerCase().includes(q) ||
            i.meta.toLowerCase().includes(q),
        )
        .map((item) => ({ kind: "mention" as const, item }));
    }
    return slashActions
      .filter(
        (s) =>
          !q ||
          s.trigger.toLowerCase().includes(q) ||
          s.label.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q),
      )
      .map((action) => ({ kind: "slash" as const, action }));
  }, [issues, people, slashActions, triggerState]);

  const clampedMenuIndex =
    menuOptions.length === 0
      ? 0
      : Math.min(activeMenuIndex, menuOptions.length - 1);

  const syncFromRichDom = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const md = serializeDomToMarkdown(el);
    lastDomMarkdownRef.current = md;
    setDocValue(md);
    const detected = detectCaretTrigger(el);
    setTriggerState(detected);
    if (detected) setActiveMenuIndex(0);
  }, [setDocValue]);

  const placeCaretAfterNode = useCallback((target: Node) => {
    const sel = window.getSelection();
    if (!sel) return;
    const nextRange = document.createRange();
    nextRange.setStartAfter(target);
    nextRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(nextRange);
  }, []);

  const commitMenuSelection = useCallback(
    (option: UnifiedMenuOption) => {
      const el = editorRef.current;
      if (!el || !triggerState) return;

      const { node, startOffset, endOffset } = triggerState;
      if (!el.contains(node)) {
        setTriggerState(null);
        return;
      }

      const replaceRange = document.createRange();
      replaceRange.setStart(node, startOffset);
      replaceRange.setEnd(node, endOffset);
      replaceRange.deleteContents();

      if (option.kind === "mention") {
        const chip = createChipElement(
          option.item.handle,
          option.item.trigger,
          option.item.accent,
        );
        const space = document.createTextNode(" ");
        replaceRange.insertNode(space);
        replaceRange.insertNode(chip);
        placeCaretAfterNode(space);
      } else {
        // Insert slash command snippet inline or as rich block
        const snippet = option.action.snippet;
        if (snippet.startsWith("> ")) {
          const bq = document.createElement("blockquote");
          bq.dataset.blockKind = "quote";
          bq.className =
            "my-1.5 border-l-2 border-[var(--accent)] bg-[var(--surface-3)]/55 pl-2.5 pr-2 py-1 rounded-r-md text-[var(--fg-2)]";
          appendInlineNodes(bq, snippet.slice(2), accentLookup);
          el.appendChild(bq);
          placeCaretAfterNode(bq);
        } else if (snippet.startsWith("## ")) {
          const h3 = document.createElement("h3");
          h3.dataset.blockKind = "heading";
          h3.className =
            "mt-1.5 mb-1 text-[13px] font-bold tracking-tight text-[var(--fg)]";
          appendInlineNodes(h3, snippet.slice(3), accentLookup);
          el.appendChild(h3);
          placeCaretAfterNode(h3);
        } else {
          const holder = document.createElement("span");
          appendInlineNodes(holder, snippet, accentLookup);
          const frag = document.createDocumentFragment();
          let lastInserted: Node | null = null;
          while (holder.firstChild) {
            lastInserted = holder.firstChild;
            frag.appendChild(holder.firstChild);
          }
          const trail = document.createTextNode(" ");
          frag.appendChild(trail);
          replaceRange.insertNode(frag);
          placeCaretAfterNode(lastInserted ? trail : trail);
        }
      }

      setTriggerState(null);
      setActiveMenuIndex(0);
      syncFromRichDom();
      el.focus();
    },
    [accentLookup, placeCaretAfterNode, syncFromRichDom, triggerState],
  );

  const insertTriggerFromToolbar = useCallback(
    (symbol: MenuTrigger) => {
      if (disabled) return;
      if (viewMode === "markdown") {
        setViewMode("rich");
        return;
      }
      const el = editorRef.current;
      if (!el) return;
      el.focus();

      const sel = window.getSelection();
      let range: Range;
      if (sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
        range = sel.getRangeAt(0);
      } else {
        range = document.createRange();
        const targetBlock = el.lastElementChild ?? el;
        range.selectNodeContents(targetBlock);
        range.collapse(false);
        sel?.removeAllRanges();
        sel?.addRange(range);
      }

      const textNode = document.createTextNode(` ${symbol}`);
      range.deleteContents();
      range.insertNode(textNode);

      const caretRange = document.createRange();
      caretRange.setStart(textNode, textNode.length);
      caretRange.collapse(true);
      sel?.removeAllRanges();
      sel?.addRange(caretRange);

      syncFromRichDom();
    },
    [disabled, syncFromRichDom, viewMode],
  );

  const applyFormat = useCallback(
    (kind: "bold" | "italic" | "code" | "quote") => {
      if (disabled) return;

      if (viewMode === "markdown") {
        const addition =
          kind === "bold"
            ? " **highlighted**"
            : kind === "italic"
              ? " *emphasis*"
              : kind === "code"
                ? " `token`"
                : "\n> Callout note";
        setDocValue((prev) => `${prev}${addition}`);
        return;
      }

      const el = editorRef.current;
      if (!el) return;
      el.focus();

      if (kind === "quote") {
        const bq = document.createElement("blockquote");
        bq.dataset.blockKind = "quote";
        bq.className =
          "my-1.5 border-l-2 border-[var(--accent)] bg-[var(--surface-3)]/55 pl-2.5 pr-2 py-1 rounded-r-md text-[var(--fg-2)]";
        const sel = window.getSelection();
        const selectedText =
          sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)
            ? sel.toString().trim()
            : "";
        if (selectedText && sel) {
          sel.getRangeAt(0).deleteContents();
          bq.textContent = selectedText;
        } else {
          bq.textContent = "Quoted design note";
        }
        el.appendChild(bq);
        placeCaretAfterNode(bq);
        syncFromRichDom();
        return;
      }

      const sel = window.getSelection();
      let range: Range;
      if (sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
        range = sel.getRangeAt(0);
      } else {
        range = document.createRange();
        const targetBlock = el.lastElementChild ?? el;
        range.selectNodeContents(targetBlock);
        range.collapse(false);
      }

      const selectedText = range.toString();
      const wrapper = document.createElement(
        kind === "bold" ? "strong" : kind === "italic" ? "em" : "code",
      );
      if (kind === "bold") {
        wrapper.className = "font-semibold text-[var(--fg)]";
      } else if (kind === "italic") {
        wrapper.className = "italic text-[var(--fg)]";
      } else {
        wrapper.className =
          "rounded border border-[var(--border)] bg-[var(--surface-3)] px-1 py-0.5 font-mono text-[11px] text-[var(--fg)]";
      }

      wrapper.textContent =
        selectedText ||
        (kind === "bold" ? "bold text" : kind === "italic" ? "italic" : "code");
      range.deleteContents();
      const spacer = document.createTextNode(" ");
      range.insertNode(spacer);
      range.insertNode(wrapper);
      placeCaretAfterNode(spacer);
      syncFromRichDom();
    },
    [disabled, placeCaretAfterNode, setDocValue, syncFromRichDom, viewMode],
  );

  const handleEditorKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (triggerState && menuOptions.length > 0) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setActiveMenuIndex((i) => (i + 1) % menuOptions.length);
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setActiveMenuIndex(
            (i) => (i - 1 + menuOptions.length) % menuOptions.length,
          );
          return;
        }
        if (e.key === "Enter" || e.key === "Tab") {
          e.preventDefault();
          commitMenuSelection(menuOptions[clampedMenuIndex]);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          setTriggerState(null);
          return;
        }
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        applyFormat("bold");
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "i") {
        e.preventDefault();
        applyFormat("italic");
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "e") {
        e.preventDefault();
        applyFormat("code");
      }
    },
    [
      applyFormat,
      clampedMenuIndex,
      commitMenuSelection,
      menuOptions,
      triggerState,
    ],
  );

  const handleCopyMarkdown = useCallback(() => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(docValue).catch(() => {});
    }
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
  }, [docValue]);

  const handleSwitchView = useCallback((nextMode: "rich" | "markdown") => {
    setViewMode(nextMode);
    setTriggerState(null);
    if (nextMode === "rich") {
      // Force fresh DOM hydration when returning from raw Markdown view
      lastDomMarkdownRef.current = null;
    }
  }, []);

  if (state !== "ready") {
    return (
      <ProShell className={className}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Loading collaborative document state"
              : state === "empty"
                ? "Blank document"
                : "Document sync failed"
          }
          detail={
            state === "empty"
              ? "Start typing or use @, #, or / to insert structured mentions."
              : state === "error"
                ? "Unable to fetch workspace mention directory."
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
            <FileText size={13} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </p>
            <p className="truncate font-mono text-[10px] text-[var(--muted)]">
              Type @ people · # issues · / commands
            </p>
          </div>
        </div>

        {/* Rich / Markdown Output Toggle */}
        <div
          role="tablist"
          aria-label="Editor view mode"
          className="flex shrink-0 items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5"
        >
          {(
            [
              { id: "rich", label: "Rich", Icon: FileText },
              { id: "markdown", label: "Markdown", Icon: FileCode },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = viewMode === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSwitchView(id)}
                className={`relative inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-semibold transition ${
                  active
                    ? "text-[var(--accent-fg)]"
                    : "text-[var(--muted)] hover:text-[var(--fg)]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`${uid}-view-pill`}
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
      </div>

      {/* Inline Formatting & Mention Trigger Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-1.5">
        <div
          role="toolbar"
          aria-label="Text formatting controls"
          className="flex items-center gap-0.5"
        >
          {(
            [
              { id: "bold", label: "Bold", Icon: Bold },
              { id: "italic", label: "Italic", Icon: Italic },
              { id: "code", label: "Inline Code", Icon: Code },
              { id: "quote", label: "Quote", Icon: Quote },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyFormat(id)}
              title={label}
              aria-label={label}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
            >
              <Icon size={13} />
            </button>
          ))}

          <span
            className="mx-1 h-4 w-px bg-[var(--border)]"
            aria-hidden="true"
          />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insertTriggerFromToolbar("@")}
            aria-label="Insert person mention"
            className="inline-flex h-7 items-center gap-0.5 rounded-md px-1.5 font-mono text-[10.5px] font-semibold text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
          >
            <AtSign size={11} />
            <span className="hidden @sm:inline">Person</span>
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insertTriggerFromToolbar("#")}
            aria-label="Insert issue reference"
            className="inline-flex h-7 items-center gap-0.5 rounded-md px-1.5 font-mono text-[10.5px] font-semibold text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
          >
            <Hash size={11} />
            <span className="hidden @sm:inline">Issue</span>
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insertTriggerFromToolbar("/")}
            aria-label="Insert slash command"
            className="inline-flex h-7 items-center gap-0.5 rounded-md px-1.5 font-mono text-[10.5px] font-semibold text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
          >
            <Slash size={11} />
            <span className="hidden @sm:inline">Slash</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleCopyMarkdown}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[10px] font-medium text-[var(--fg)] transition hover:border-[var(--border-hi)]"
        >
          {copied ? (
            <>
              <Check size={10} className="text-[var(--accent)]" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy size={10} />
              <span>Copy MD</span>
            </>
          )}
        </button>
      </div>

      {/* Main Editor Surface */}
      <div className="relative p-3">
        {viewMode === "rich" ? (
          <div className="relative">
            <div
              ref={editorRef}
              contentEditable={!disabled}
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-label="Rich document editor with mentions and slash commands"
              data-placeholder={placeholder}
              onInput={syncFromRichDom}
              onKeyDown={handleEditorKeyDown}
              onClick={() => {
                const el = editorRef.current;
                if (el) setTriggerState(detectCaretTrigger(el));
              }}
              className="min-h-[144px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2.5 text-[12.5px] leading-relaxed text-[var(--fg)] transition focus:border-[var(--accent)] focus:outline-none"
            />

            {/* Keyboard-navigable @person / #issue / /slash Popover */}
            <AnimatePresence>
              {triggerState && (
                <motion.div
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                  transition={snappy}
                  role="listbox"
                  aria-label={
                    triggerState.trigger === "@"
                      ? "Mention person suggestions"
                      : triggerState.trigger === "#"
                        ? "Reference issue suggestions"
                        : "Slash command suggestions"
                  }
                  className="mt-2 overflow-hidden rounded-xl border border-[var(--border-hi)] bg-[var(--surface)] shadow-lg"
                >
                  <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-2.5 py-1.5 font-mono text-[10px] text-[var(--muted)]">
                    <span>
                      {triggerState.trigger === "@"
                        ? "Mention Person"
                        : triggerState.trigger === "#"
                          ? "Reference Issue"
                          : "Slash Commands"}
                      {triggerState.query
                        ? ` · “${triggerState.trigger}${triggerState.query}”`
                        : ""}
                    </span>
                    <span>↑↓ · ↵ insert · Esc</span>
                  </div>

                  {menuOptions.length === 0 ? (
                    <div className="px-3 py-3 text-center text-[11px] text-[var(--muted)]">
                      No matches for &ldquo;{triggerState.trigger}
                      {triggerState.query}&rdquo;
                    </div>
                  ) : (
                    <div className="max-h-[168px] overflow-y-auto p-1">
                      {menuOptions.map((opt, idx) => {
                        const isActive = idx === clampedMenuIndex;
                        if (opt.kind === "mention") {
                          return (
                            <button
                              key={opt.item.id}
                              type="button"
                              role="option"
                              aria-selected={isActive}
                              onMouseEnter={() => setActiveMenuIndex(idx)}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                commitMenuSelection(opt);
                              }}
                              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition ${
                                isActive
                                  ? "bg-[var(--surface-3)]"
                                  : "hover:bg-[var(--surface-2)]"
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-bold"
                                  style={{
                                    background: `color-mix(in srgb, ${opt.item.accent} 16%, transparent)`,
                                    color: `color-mix(in srgb, ${opt.item.accent} 80%, var(--fg))`,
                                  }}
                                >
                                  {opt.item.trigger}
                                </span>
                                <div className="min-w-0">
                                  <span className="block truncate text-[11.5px] font-semibold text-[var(--fg)]">
                                    {opt.item.handle}{" "}
                                    <span className="font-normal text-[var(--muted)]">
                                      {opt.item.label}
                                    </span>
                                  </span>
                                </div>
                              </div>
                              <span className="shrink-0 rounded bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[9.5px] text-[var(--muted)]">
                                {opt.item.meta}
                              </span>
                            </button>
                          );
                        }
                        return (
                          <button
                            key={opt.action.id}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            onMouseEnter={() => setActiveMenuIndex(idx)}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              commitMenuSelection(opt);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition ${
                              isActive
                                ? "bg-[var(--surface-3)]"
                                : "hover:bg-[var(--surface-2)]"
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="block truncate font-mono text-[11px] font-semibold text-[var(--fg)]">
                                {opt.action.trigger}{" "}
                                <span className="font-sans font-normal text-[var(--muted)]">
                                  — {opt.action.label}
                                </span>
                              </span>
                              <span className="block truncate text-[10px] text-[var(--muted)]">
                                {opt.action.description}
                              </span>
                            </div>
                            <span className="shrink-0 font-mono text-[9.5px] text-[var(--muted)]">
                              ↵
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <div className="space-y-1.5">
            <textarea
              value={docValue}
              onChange={(e) => setDocValue(e.target.value)}
              disabled={disabled}
              aria-label="Live Markdown output source"
              rows={6}
              className="min-h-[144px] w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5 font-mono text-[11.5px] leading-relaxed text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        )}

        {/* Word, Mention & Issue Telemetry Footer */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-0.5 font-mono text-[10px] tabular-nums text-[var(--muted)]">
          <div className="flex flex-wrap items-center gap-2">
            <span>{stats.words} words</span>
            <span aria-hidden="true">·</span>
            <span>{stats.mentions.length} @mentions</span>
            <span aria-hidden="true">·</span>
            <span>{stats.issues.length} #issues</span>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {stats.mentions.slice(0, 3).map((handle) => (
              <span
                key={handle}
                className="rounded border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[9.5px] text-[var(--fg-2)]"
              >
                {handle}
              </span>
            ))}
            {stats.issues.slice(0, 2).map((refKey) => (
              <span
                key={refKey}
                className="rounded border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[9.5px] text-[var(--fg-2)]"
              >
                {refKey}
              </span>
            ))}
          </div>
        </div>
      </div>
    </ProShell>
  );
}

export default ProMentionDocEditor;
