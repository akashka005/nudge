"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  ChevronRight,
  FileCode2,
  FileJson,
  FilePlus2,
  FileText,
  Folder,
  FolderInput,
  FolderOpen,
  Palette,
  Pencil,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type TreeNodeKind = "folder" | "file";

export interface TreeNode {
  id: string;
  name: string;
  kind: TreeNodeKind;
  badge?: string;
  modified?: boolean;
  children?: TreeNode[];
}

export interface ProVirtualTreeSidebarProps {
  title?: string;
  nodes?: TreeNode[];
  defaultNodes?: TreeNode[];
  onNodesChange?: (next: TreeNode[]) => void;
  selectedId?: string | null;
  defaultSelectedId?: string | null;
  onSelect?: (id: string | null) => void;
  searchQuery?: string;
  defaultSearchQuery?: string;
  onSearchChange?: (query: string) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const DEFAULT_TREE_NODES: TreeNode[] = [
  {
    id: "dir-app",
    name: "app",
    kind: "folder",
    children: [
      { id: "file-layout", name: "layout.tsx", kind: "file", badge: "TSX" },
      {
        id: "file-page",
        name: "page.tsx",
        kind: "file",
        badge: "TSX",
        modified: true,
      },
      {
        id: "dir-api",
        name: "api",
        kind: "folder",
        children: [
          { id: "file-route", name: "route.ts", kind: "file", badge: "TS" },
          { id: "file-health", name: "health.ts", kind: "file", badge: "TS" },
        ],
      },
    ],
  },
  {
    id: "dir-components",
    name: "components",
    kind: "folder",
    children: [
      {
        id: "dir-nav",
        name: "navigation",
        kind: "folder",
        children: [
          {
            id: "file-spotlight",
            name: "spotlight-tour.tsx",
            kind: "file",
            badge: "TSX",
            modified: true,
          },
          {
            id: "file-tree",
            name: "virtual-tree.tsx",
            kind: "file",
            badge: "TSX",
          },
        ],
      },
      { id: "file-button", name: "button.tsx", kind: "file", badge: "TSX" },
    ],
  },
  {
    id: "dir-lib",
    name: "lib",
    kind: "folder",
    children: [
      { id: "file-fuzzy", name: "fuzzy-search.ts", kind: "file", badge: "TS" },
      { id: "file-motion", name: "motion.ts", kind: "file", badge: "TS" },
      { id: "file-schema", name: "schema.json", kind: "file", badge: "JSON" },
    ],
  },
  {
    id: "file-tokens",
    name: "tokens.css",
    kind: "file",
    badge: "CSS",
    modified: true,
  },
  { id: "file-config", name: "next.config.ts", kind: "file", badge: "TS" },
];

interface FuzzyResult {
  matched: boolean;
  indices: number[];
}

function fuzzyMatch(query: string, text: string): FuzzyResult {
  const q = query.trim().toLowerCase();
  if (!q) return { matched: true, indices: [] };
  const lower = text.toLowerCase();
  const indices: number[] = [];
  let qi = 0;
  for (let i = 0; i < lower.length && qi < q.length; i++) {
    if (lower[i] === q[qi]) {
      indices.push(i);
      qi++;
    }
  }
  return { matched: qi === q.length, indices: qi === q.length ? indices : [] };
}

interface FilteredTreeNode {
  node: TreeNode;
  matchIndices: number[];
  autoExpanded: boolean;
  children: FilteredTreeNode[];
}

function filterTree(nodes: TreeNode[], query: string): FilteredTreeNode[] {
  const trimmed = query.trim();
  const result: FilteredTreeNode[] = [];
  for (const node of nodes) {
    const selfMatch = fuzzyMatch(trimmed, node.name);
    const filteredChildren =
      node.kind === "folder" && node.children
        ? filterTree(node.children, trimmed)
        : [];

    if (!trimmed) {
      result.push({
        node,
        matchIndices: [],
        autoExpanded: false,
        children: filteredChildren,
      });
    } else if (selfMatch.matched || filteredChildren.length > 0) {
      result.push({
        node,
        matchIndices: selfMatch.indices,
        autoExpanded: filteredChildren.length > 0,
        children: filteredChildren,
      });
    }
  }
  return result;
}

interface VisibleRow {
  node: TreeNode;
  depth: number;
  parentId: string | null;
  posInSet: number;
  setSize: number;
  isExpanded: boolean;
  matchIndices: number[];
}

function flattenVisible(
  items: FilteredTreeNode[],
  expandedSet: ReadonlySet<string>,
  hasQuery: boolean,
  depth = 0,
  parentId: string | null = null,
): VisibleRow[] {
  const rows: VisibleRow[] = [];
  const setSize = items.length;
  items.forEach((item, idx) => {
    const isFolder = item.node.kind === "folder";
    const isExpanded =
      isFolder &&
      (hasQuery
        ? item.autoExpanded || expandedSet.has(item.node.id)
        : expandedSet.has(item.node.id));
    rows.push({
      node: item.node,
      depth,
      parentId,
      posInSet: idx + 1,
      setSize,
      isExpanded,
      matchIndices: item.matchIndices,
    });
    if (isFolder && isExpanded && item.children.length > 0) {
      rows.push(
        ...flattenVisible(
          item.children,
          expandedSet,
          hasQuery,
          depth + 1,
          item.node.id,
        ),
      );
    }
  });
  return rows;
}

function inferBadge(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".tsx")) return "TSX";
  if (lower.endsWith(".ts")) return "TS";
  if (lower.endsWith(".css")) return "CSS";
  if (lower.endsWith(".json")) return "JSON";
  if (lower.endsWith(".md")) return "MD";
  return "FILE";
}

function findNodeById(nodes: TreeNode[], id: string): TreeNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    if (node.children) {
      const found = findNodeById(node.children, id);
      if (found) return found;
    }
  }
  return null;
}

function findParentId(
  nodes: TreeNode[],
  targetId: string,
  parentId: string | null = null,
): string | null {
  for (const node of nodes) {
    if (node.id === targetId) return parentId;
    if (node.children) {
      const found = findParentId(node.children, targetId, node.id);
      if (found !== null) return found;
    }
  }
  return null;
}

function isDescendant(
  nodes: TreeNode[],
  ancestorId: string,
  candidateId: string,
): boolean {
  const ancestor = findNodeById(nodes, ancestorId);
  if (!ancestor || !ancestor.children) return false;
  return findNodeById(ancestor.children, candidateId) !== null;
}

function renameNodeInTree(
  nodes: TreeNode[],
  id: string,
  newName: string,
): TreeNode[] {
  return nodes.map((node) => {
    if (node.id === id) {
      return {
        ...node,
        name: newName,
        badge: node.kind === "file" ? inferBadge(newName) : node.badge,
      };
    }
    if (node.children) {
      return {
        ...node,
        children: renameNodeInTree(node.children, id, newName),
      };
    }
    return node;
  });
}

function insertChildInTree(
  nodes: TreeNode[],
  targetFolderId: string | null,
  newNode: TreeNode,
): TreeNode[] {
  if (targetFolderId === null) {
    return [...nodes, newNode];
  }
  return nodes.map((node) => {
    if (node.id === targetFolderId && node.kind === "folder") {
      return {
        ...node,
        children: [...(node.children ?? []), newNode],
      };
    }
    if (node.children) {
      return {
        ...node,
        children: insertChildInTree(node.children, targetFolderId, newNode),
      };
    }
    return node;
  });
}

function removeNodeFromTree(
  nodes: TreeNode[],
  id: string,
): { remaining: TreeNode[]; removed: TreeNode | null } {
  let removed: TreeNode | null = null;
  const remaining: TreeNode[] = [];
  for (const node of nodes) {
    if (node.id === id) {
      removed = node;
      continue;
    }
    if (node.children) {
      const childRes = removeNodeFromTree(node.children, id);
      if (childRes.removed) removed = childRes.removed;
      remaining.push({ ...node, children: childRes.remaining });
    } else {
      remaining.push(node);
    }
  }
  return { remaining, removed };
}

function collectFolderOptions(
  nodes: TreeNode[],
  prefix = "",
): Array<{ id: string; path: string }> {
  const list: Array<{ id: string; path: string }> = [];
  for (const node of nodes) {
    if (node.kind === "folder") {
      const path = prefix ? `${prefix}/${node.name}` : node.name;
      list.push({ id: node.id, path });
      if (node.children) {
        list.push(...collectFolderOptions(node.children, path));
      }
    }
  }
  return list;
}

function getNodePath(
  nodes: TreeNode[],
  id: string,
  prefix = "",
): string | null {
  for (const node of nodes) {
    const path = prefix ? `${prefix}/${node.name}` : node.name;
    if (node.id === id) return path;
    if (node.children) {
      const found = getNodePath(node.children, id, path);
      if (found) return found;
    }
  }
  return null;
}

function FileGlyph({ name }: { name: string }) {
  const lower = name.toLowerCase();
  if (lower.endsWith(".css")) {
    return <Palette size={13} className="shrink-0 text-sky-400" />;
  }
  if (lower.endsWith(".json")) {
    return <FileJson size={13} className="shrink-0 text-amber-400" />;
  }
  if (lower.endsWith(".ts") || lower.endsWith(".tsx")) {
    return <FileCode2 size={13} className="shrink-0 text-[var(--accent)]" />;
  }
  return <FileText size={13} className="shrink-0 text-[var(--muted)]" />;
}

function HighlightedLabel({
  text,
  indices,
}: {
  text: string;
  indices: number[];
}) {
  if (indices.length === 0) return <>{text}</>;
  const hitSet = new Set(indices);
  return (
    <>
      {Array.from(text).map((ch, idx) =>
        hitSet.has(idx) ? (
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

export function ProVirtualTreeSidebar({
  title = "Workspace Explorer",
  nodes,
  defaultNodes = DEFAULT_TREE_NODES,
  onNodesChange,
  selectedId,
  defaultSelectedId = "file-spotlight",
  onSelect,
  searchQuery,
  defaultSearchQuery = "",
  onSearchChange,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProVirtualTreeSidebarProps) {
  const uid = useId();
  const { snappy, reduced } = useProMotion();

  const [treeNodes, setTreeNodes] = useControllable<TreeNode[]>(
    nodes,
    defaultNodes,
    onNodesChange,
  );
  const [activeId, setActiveId] = useControllable<string | null>(
    selectedId,
    defaultSelectedId,
    onSelect,
  );
  const [query, setQuery] = useControllable<string>(
    searchQuery,
    defaultSearchQuery,
    onSearchChange,
  );

  const [expandedIds, setExpandedIds] = useState<string[]>([
    "dir-app",
    "dir-components",
    "dir-nav",
  ]);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [movingId, setMovingId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | "root" | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [fileCounter, setFileCounter] = useState(1);

  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingId]);

  const showNotice = useCallback((message: string) => {
    setStatusNotice(message);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setStatusNotice(null), 2600);
  }, []);

  const expandedSet = useMemo(() => new Set(expandedIds), [expandedIds]);
  const hasQuery = query.trim().length > 0;

  const filteredTree = useMemo(
    () => filterTree(treeNodes, query),
    [treeNodes, query],
  );

  const visibleRows = useMemo(
    () => flattenVisible(filteredTree, expandedSet, hasQuery),
    [filteredTree, expandedSet, hasQuery],
  );

  const folderOptions = useMemo(
    () => collectFolderOptions(treeNodes),
    [treeNodes],
  );

  const selectedPath = useMemo(() => {
    if (!activeId) return "workspace";
    return getNodePath(treeNodes, activeId) ?? "workspace";
  }, [activeId, treeNodes]);

  const movingNode = useMemo(
    () => (movingId ? findNodeById(treeNodes, movingId) : null),
    [movingId, treeNodes],
  );

  const toggleExpand = useCallback((folderId: string) => {
    setExpandedIds((prev) =>
      prev.includes(folderId)
        ? prev.filter((id) => id !== folderId)
        : [...prev, folderId],
    );
  }, []);

  const ensureExpanded = useCallback((folderId: string) => {
    setExpandedIds((prev) =>
      prev.includes(folderId) ? prev : [...prev, folderId],
    );
  }, []);

  const focusRowById = useCallback(
    (id: string) => {
      setActiveId(id);
      requestAnimationFrame(() => {
        itemRefs.current.get(id)?.focus();
      });
    },
    [setActiveId],
  );

  const beginRename = useCallback(
    (node: TreeNode) => {
      if (disabled) return;
      setMovingId(null);
      setRenamingId(node.id);
      setRenameDraft(node.name);
    },
    [disabled],
  );

  const commitRename = useCallback(() => {
    if (!renamingId) return;
    const trimmed = renameDraft.trim();
    if (trimmed) {
      setTreeNodes((prev) => renameNodeInTree(prev, renamingId, trimmed));
      showNotice(`Renamed to "${trimmed}"`);
    }
    const targetId = renamingId;
    setRenamingId(null);
    requestAnimationFrame(() => {
      itemRefs.current.get(targetId)?.focus();
    });
  }, [renameDraft, renamingId, setTreeNodes, showNotice]);

  const cancelRename = useCallback(() => {
    const targetId = renamingId;
    setRenamingId(null);
    if (targetId) {
      requestAnimationFrame(() => {
        itemRefs.current.get(targetId)?.focus();
      });
    }
  }, [renamingId]);

  const handleCreateFile = useCallback(
    (explicitFolderId?: string | null) => {
      if (disabled) return;
      let targetFolderId: string | null = null;
      if (explicitFolderId !== undefined) {
        targetFolderId = explicitFolderId;
      } else if (activeId) {
        const selected = findNodeById(treeNodes, activeId);
        if (selected?.kind === "folder") {
          targetFolderId = selected.id;
        } else {
          targetFolderId = findParentId(treeNodes, activeId);
        }
      }

      const nextName = `module-${fileCounter}.ts`;
      const newId = `file-new-${fileCounter}`;
      const newNode: TreeNode = {
        id: newId,
        name: nextName,
        kind: "file",
        badge: "TS",
        modified: true,
      };

      setFileCounter((c) => c + 1);
      if (query.trim()) setQuery("");
      setTreeNodes((prev) => insertChildInTree(prev, targetFolderId, newNode));
      if (targetFolderId) ensureExpanded(targetFolderId);
      setActiveId(newId);
      setRenamingId(newId);
      setRenameDraft(nextName);
      setMovingId(null);
    },
    [
      activeId,
      disabled,
      ensureExpanded,
      fileCounter,
      query,
      setActiveId,
      setQuery,
      setTreeNodes,
      treeNodes,
    ],
  );

  const canReparent = useCallback(
    (sourceId: string, destinationFolderId: string | null): boolean => {
      if (destinationFolderId === sourceId) return false;
      if (
        destinationFolderId !== null &&
        isDescendant(treeNodes, sourceId, destinationFolderId)
      ) {
        return false;
      }
      const currentParent = findParentId(treeNodes, sourceId);
      return currentParent !== destinationFolderId;
    },
    [treeNodes],
  );

  const executeReparent = useCallback(
    (sourceId: string, destinationFolderId: string | null) => {
      if (disabled || !canReparent(sourceId, destinationFolderId)) return;
      const sourceNode = findNodeById(treeNodes, sourceId);
      if (!sourceNode) return;
      const destinationName =
        destinationFolderId === null
          ? "workspace root"
          : (getNodePath(treeNodes, destinationFolderId) ?? "folder");

      setTreeNodes((prev) => {
        const { remaining, removed } = removeNodeFromTree(prev, sourceId);
        if (!removed) return prev;
        return insertChildInTree(remaining, destinationFolderId, removed);
      });

      if (destinationFolderId) ensureExpanded(destinationFolderId);
      setActiveId(sourceId);
      setMovingId(null);
      setDraggedId(null);
      setDropTargetId(null);
      showNotice(`Moved "${sourceNode.name}" → ${destinationName}`);
    },
    [
      canReparent,
      disabled,
      ensureExpanded,
      setActiveId,
      setTreeNodes,
      showNotice,
      treeNodes,
    ],
  );

  const handleTreeKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>, row: VisibleRow, rowIndex: number) => {
      if (disabled || renamingId === row.node.id) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        const next = visibleRows[rowIndex + 1];
        if (next) focusRowById(next.node.id);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const prev = visibleRows[rowIndex - 1];
        if (prev) focusRowById(prev.node.id);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (row.node.kind === "folder") {
          if (!row.isExpanded) {
            ensureExpanded(row.node.id);
          } else {
            const firstChild = visibleRows[rowIndex + 1];
            if (firstChild && firstChild.parentId === row.node.id) {
              focusRowById(firstChild.node.id);
            }
          }
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (row.node.kind === "folder" && row.isExpanded) {
          toggleExpand(row.node.id);
        } else if (row.parentId) {
          focusRowById(row.parentId);
        }
      } else if (e.key === "Home") {
        e.preventDefault();
        if (visibleRows[0]) focusRowById(visibleRows[0].node.id);
      } else if (e.key === "End") {
        e.preventDefault();
        const last = visibleRows[visibleRows.length - 1];
        if (last) focusRowById(last.node.id);
      } else if (e.key === "F2") {
        e.preventDefault();
        beginRename(row.node);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (row.node.kind === "folder") {
          toggleExpand(row.node.id);
        } else {
          setActiveId(row.node.id);
        }
      } else if (e.key === "Escape" && movingId) {
        e.preventDefault();
        setMovingId(null);
      }
    },
    [
      beginRename,
      disabled,
      ensureExpanded,
      focusRowById,
      movingId,
      renamingId,
      setActiveId,
      toggleExpand,
      visibleRows,
    ],
  );

  const handleDragStart = useCallback(
    (e: DragEvent<HTMLDivElement>, id: string) => {
      if (disabled) return;
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", id);
      setDraggedId(id);
      setMovingId(id);
    },
    [disabled],
  );

  const handleDragOverFolder = useCallback(
    (e: DragEvent<HTMLElement>, folderId: string | "root") => {
      const sourceId = draggedId ?? movingId;
      if (!sourceId) return;
      const dest = folderId === "root" ? null : folderId;
      if (!canReparent(sourceId, dest)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      setDropTargetId(folderId);
    },
    [canReparent, draggedId, movingId],
  );

  const handleDropOnFolder = useCallback(
    (e: DragEvent<HTMLElement>, folderId: string | "root") => {
      e.preventDefault();
      const sourceId = draggedId ?? movingId;
      if (!sourceId) return;
      executeReparent(sourceId, folderId === "root" ? null : folderId);
    },
    [draggedId, executeReparent, movingId],
  );

  if (state !== "ready") {
    return (
      <ProShell className={className}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Indexing workspace file tree"
              : state === "empty"
                ? "Empty workspace"
                : "Failed to load file tree"
          }
          detail={
            state === "empty"
              ? "Create your first file to start organizing modules."
              : state === "error"
                ? "File watcher disconnected from repository index."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const renderTreeBranch = (
    items: FilteredTreeNode[],
    depth: number,
  ): ReactNode => {
    return items.map((item) => {
      const { node, matchIndices, children } = item;
      const rowIndex = visibleRows.findIndex((r) => r.node.id === node.id);
      const rowMeta = visibleRows[rowIndex];
      const isFolder = node.kind === "folder";
      const isExpanded = rowMeta?.isExpanded ?? false;
      const isSelected = activeId === node.id;
      const isRenaming = renamingId === node.id;
      const isBeingMoved = movingId === node.id;
      const isDropHover = dropTargetId === node.id;
      const canDropHere =
        isFolder && movingId !== null && canReparent(movingId, node.id);

      const isFocusable =
        activeId === node.id ||
        (!visibleRows.some((r) => r.node.id === activeId) && rowIndex === 0);

      return (
        <div
          key={node.id}
          role="treeitem"
          aria-selected={isSelected}
          aria-expanded={isFolder ? isExpanded : undefined}
          aria-level={depth + 1}
          aria-setsize={rowMeta?.setSize ?? items.length}
          aria-posinset={rowMeta?.posInSet ?? 1}
          tabIndex={isFocusable ? 0 : -1}
          ref={(el) => {
            if (el) itemRefs.current.set(node.id, el);
            else itemRefs.current.delete(node.id);
          }}
          onKeyDown={(e) => {
            if (rowMeta && rowIndex >= 0) handleTreeKeyDown(e, rowMeta, rowIndex);
          }}
          draggable={!disabled && !isRenaming}
          onDragStart={(e) => handleDragStart(e, node.id)}
          onDragEnd={() => {
            setDraggedId(null);
            setDropTargetId(null);
          }}
          onDragOver={
            isFolder ? (e) => handleDragOverFolder(e, node.id) : undefined
          }
          onDragLeave={
            isFolder
              ? () =>
                  setDropTargetId((prev) => (prev === node.id ? null : prev))
              : undefined
          }
          onDrop={isFolder ? (e) => handleDropOnFolder(e, node.id) : undefined}
          className="outline-none"
        >
          <div
            onClick={() => {
              if (disabled || isRenaming) return;
              if (movingId && isFolder && canReparent(movingId, node.id)) {
                executeReparent(movingId, node.id);
                return;
              }
              setActiveId(node.id);
              if (isFolder) toggleExpand(node.id);
            }}
            style={{ paddingLeft: `${depth * 14 + 8}px` }}
            className={`group relative flex h-8 cursor-pointer items-center justify-between gap-1.5 rounded-lg pr-2 text-[12px] transition ${
              isDropHover
                ? "bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
                : isBeingMoved
                  ? "border border-dashed border-[var(--accent)] bg-[var(--accent-soft)]/50"
                  : isSelected
                    ? "bg-[var(--surface-3)] text-[var(--fg)]"
                    : "text-[var(--fg-2)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
            }`}
          >
            {/* Active Selection Accent Rail */}
            {isSelected && !isDropHover && (
              <motion.span
                layoutId={`${uid}-tree-active-rail`}
                transition={snappy}
                aria-hidden="true"
                className="absolute top-1.5 bottom-1.5 left-0.5 w-[2.5px] rounded-full bg-[var(--accent)]"
              />
            )}

            {/* Left Icon + Name / Rename Input */}
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              {isFolder ? (
                <motion.span
                  animate={{ rotate: isExpanded ? 90 : 0 }}
                  transition={snappy}
                  className="flex h-4 w-4 shrink-0 items-center justify-center text-[var(--muted)]"
                >
                  <ChevronRight size={12} />
                </motion.span>
              ) : (
                <span className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}

              {isFolder ? (
                isExpanded ? (
                  <FolderOpen
                    size={13}
                    className="shrink-0 text-[var(--accent)]"
                  />
                ) : (
                  <Folder size={13} className="shrink-0 text-[var(--muted)]" />
                )
              ) : (
                <FileGlyph name={node.name} />
              )}

              {isRenaming ? (
                <input
                  ref={renameInputRef}
                  type="text"
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  onBlur={commitRename}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitRename();
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      cancelRename();
                    }
                  }}
                  aria-label={`Rename ${node.name}`}
                  className="min-w-0 flex-1 rounded border border-[var(--accent)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11.5px] text-[var(--fg)] focus:outline-none"
                />
              ) : (
                <span className="truncate font-medium tracking-tight">
                  <HighlightedLabel text={node.name} indices={matchIndices} />
                </span>
              )}

              {node.modified && !isRenaming && (
                <span
                  title="Modified"
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]"
                />
              )}
            </div>

            {/* Right Metadata & Row Actions */}
            {!isRenaming && (
              <div className="flex shrink-0 items-center gap-1">
                {canDropHere ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      executeReparent(movingId, node.id);
                    }}
                    className="rounded-md bg-[var(--accent)] px-1.5 py-0.5 text-[9.5px] font-semibold text-[var(--accent-fg)] transition hover:brightness-110"
                  >
                    Drop here
                  </button>
                ) : (
                  <>
                    {node.badge && (
                      <span className="hidden rounded bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--muted)] group-hover:hidden @md:inline-block">
                        {node.badge}
                      </span>
                    )}
                    <div
                      className={`flex items-center gap-0.5 ${
                        isSelected
                          ? "opacity-100"
                          : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
                      } transition-opacity`}
                    >
                      {isFolder && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCreateFile(node.id);
                          }}
                          aria-label={`New file inside ${node.name}`}
                          title="New file here"
                          className="rounded p-1 text-[var(--muted)] transition hover:bg-[var(--surface)] hover:text-[var(--fg)]"
                        >
                          <FilePlus2 size={11} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          beginRename(node);
                        }}
                        aria-label={`Rename ${node.name}`}
                        title="Rename (F2)"
                        className="rounded p-1 text-[var(--muted)] transition hover:bg-[var(--surface)] hover:text-[var(--fg)]"
                      >
                        <Pencil size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMovingId((prev) =>
                            prev === node.id ? null : node.id,
                          );
                        }}
                        aria-label={`Move ${node.name}`}
                        title="Move / reparent"
                        className={`rounded p-1 transition ${
                          isBeingMoved
                            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]"
                        }`}
                      >
                        <FolderInput size={11} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Nested Children Group */}
          <AnimatePresence initial={false}>
            {isFolder && isExpanded && children.length > 0 && (
              <motion.div
                role="group"
                initial={reduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                transition={snappy}
                className="overflow-hidden"
              >
                {renderTreeBranch(children, depth + 1)}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      );
    });
  };

  return (
    <ProShell
      className={`@container flex flex-col ${disabled ? "pointer-events-none opacity-60" : ""} ${className}`}
    >
      {/* Header Toolbar */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
            <FolderOpen size={13} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </p>
            <p className="truncate font-mono text-[10px] text-[var(--muted)]">
              {selectedPath}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleCreateFile()}
          disabled={disabled}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-fg)] shadow-sm transition hover:brightness-110"
        >
          <FilePlus2 size={12} />
          <span>+ File</span>
        </button>
      </div>

      {/* Live Fuzzy Filter Input */}
      <div className="border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2">
        <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 focus-within:border-[var(--accent)]">
          <Search size={12} className="shrink-0 text-[var(--muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={disabled}
            placeholder="Fuzzy filter files (e.g. tok, spt, rts)..."
            aria-label="Filter workspace tree"
            className="min-w-0 flex-1 bg-transparent text-[11.5px] text-[var(--fg)] placeholder:text-[var(--muted)] focus:outline-none"
          />
          {hasQuery && (
            <div className="flex shrink-0 items-center gap-1">
              <span className="rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[var(--accent)]">
                {visibleRows.length}
              </span>
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear filter"
                className="rounded p-0.5 text-[var(--muted)] hover:text-[var(--fg)]"
              >
                <X size={11} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Active Move / Reparent Banner */}
      <AnimatePresence initial={false}>
        {movingNode && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={snappy}
            className="overflow-hidden border-b border-[var(--accent)]/30 bg-[var(--accent-soft)]/50"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div className="flex min-w-0 items-center gap-1.5 text-[11px]">
                <FolderInput
                  size={12}
                  className="shrink-0 text-[var(--accent)]"
                />
                <span className="truncate font-medium text-[var(--fg)]">
                  Reparent{" "}
                  <code className="font-mono font-semibold text-[var(--accent)]">
                    {movingNode.name}
                  </code>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {canReparent(movingNode.id, null) && (
                  <button
                    type="button"
                    onClick={() => executeReparent(movingNode.id, null)}
                    onDragOver={(e) => handleDragOverFolder(e, "root")}
                    onDrop={(e) => handleDropOnFolder(e, "root")}
                    className="rounded-md border border-[var(--accent)]/40 bg-[var(--surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--fg)] transition hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]"
                  >
                    / root
                  </button>
                )}
                {folderOptions
                  .filter((f) => canReparent(movingNode.id, f.id))
                  .slice(0, 3)
                  .map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => executeReparent(movingNode.id, f.id)}
                      className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--fg-2)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      {f.path}/
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => setMovingId(null)}
                  aria-label="Cancel move"
                  className="rounded p-0.5 text-[var(--muted)] hover:text-[var(--fg)]"
                >
                  <X size={12} />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* WAI-ARIA Tree Canvas */}
      <div
        role="tree"
        aria-label={title}
        onDragOver={(e) => handleDragOverFolder(e, "root")}
        onDrop={(e) => handleDropOnFolder(e, "root")}
        className={`max-h-[300px] min-h-[220px] overflow-y-auto p-2 ${
          dropTargetId === "root" ? "bg-[var(--accent-soft)]/25" : ""
        }`}
      >
        {filteredTree.length > 0 ? (
          renderTreeBranch(filteredTree, 0)
        ) : (
          <div className="flex min-h-[170px] flex-col items-center justify-center gap-1.5 px-4 text-center">
            <Sparkles size={16} className="text-[var(--muted)]" />
            <p className="text-[12px] font-medium text-[var(--fg)]">
              No files match &ldquo;{query}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="mt-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-medium text-[var(--fg-2)] hover:border-[var(--border-hi)]"
            >
              Reset filter
            </button>
          </div>
        )}
      </div>

      {/* Footer Hints & Live Action Toast */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/60 px-3 py-2 text-[10px] text-[var(--muted)]">
        <AnimatePresence mode="wait" initial={false}>
          {statusNotice ? (
            <motion.span
              key="notice"
              initial={{ opacity: 0, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              transition={snappy}
              className="inline-flex items-center gap-1 font-medium text-[var(--accent)]"
            >
              <Check size={11} />
              {statusNotice}
            </motion.span>
          ) : (
            <motion.span
              key="hints"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="truncate"
            >
              ↑↓←→ navigate · F2 rename · drag to reparent
            </motion.span>
          )}
        </AnimatePresence>
        <span className="shrink-0 font-mono text-[10px] text-[var(--muted-2)]">
          {visibleRows.length} visible
        </span>
      </div>
    </ProShell>
  );
}

export default ProVirtualTreeSidebar;
