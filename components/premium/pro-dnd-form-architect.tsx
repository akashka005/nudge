"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  AnimatePresence,
  Reorder,
  motion,
  useDragControls,
} from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Eye,
  GripVertical,
  Layers,
  ListFilter,
  Mail,
  RotateCcw,
  Sliders,
  Star,
  ToggleLeft,
  Trash2,
  Type,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type FormFieldType = "text" | "email" | "select" | "toggle" | "rating";
export type FormArchitectMode = "builder" | "preview" | "schema";

export interface FormFieldSchema {
  id: string;
  type: FormFieldType;
  label: string;
  placeholder: string;
  required: boolean;
  options?: string[];
  maxRating?: number;
}

export interface ProDndFormArchitectProps {
  title?: string;
  fields?: FormFieldSchema[];
  defaultFields?: FormFieldSchema[];
  onFieldsChange?: (fields: FormFieldSchema[]) => void;
  mode?: FormArchitectMode;
  defaultMode?: FormArchitectMode;
  onModeChange?: (mode: FormArchitectMode) => void;
  onPreviewSubmit?: (values: Record<string, string | boolean | number>) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const DEFAULT_FORM_FIELDS: FormFieldSchema[] = [
  {
    id: "fld-name",
    type: "text",
    label: "Workspace Name",
    placeholder: "e.g. Acme Edge Cloud",
    required: true,
  },
  {
    id: "fld-email",
    type: "email",
    label: "Billing Email",
    placeholder: "ops@acme.dev",
    required: true,
  },
  {
    id: "fld-plan",
    type: "select",
    label: "Deployment Region",
    placeholder: "Choose primary PoP",
    required: true,
    options: ["US East (iad1)", "EU Central (fra1)", "AP Northeast (hnd1)"],
  },
  {
    id: "fld-toggle",
    type: "toggle",
    label: "Enable Zero-Downtime Canary",
    placeholder: "Route 10% traffic before full promotion",
    required: false,
  },
  {
    id: "fld-rating",
    type: "rating",
    label: "Onboarding Experience",
    placeholder: "Rate setup ergonomics (1–5)",
    required: true,
    maxRating: 5,
  },
];

interface PaletteItem {
  type: FormFieldType;
  label: string;
  defaultLabel: string;
  defaultPlaceholder: string;
  Icon: typeof Type;
}

const PALETTE_ITEMS: readonly PaletteItem[] = [
  {
    type: "text",
    label: "Text",
    defaultLabel: "Project Label",
    defaultPlaceholder: "Enter short text...",
    Icon: Type,
  },
  {
    type: "email",
    label: "Email",
    defaultLabel: "Work Email",
    defaultPlaceholder: "team@company.com",
    Icon: Mail,
  },
  {
    type: "select",
    label: "Select",
    defaultLabel: "Plan Tier",
    defaultPlaceholder: "Choose an option",
    Icon: ListFilter,
  },
  {
    type: "toggle",
    label: "Toggle",
    defaultLabel: "Opt-in Feature",
    defaultPlaceholder: "Enable automated alerts",
    Icon: ToggleLeft,
  },
  {
    type: "rating",
    label: "Rating",
    defaultLabel: "Satisfaction Score",
    defaultPlaceholder: "Score from 1 to 5",
    Icon: Star,
  },
];

function slugifyKey(label: string, fallbackId: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return slug || fallbackId.replace(/[^a-z0-9_]/gi, "_");
}

function buildJsonSchema(fields: FormFieldSchema[]) {
  const properties: Record<string, Record<string, unknown>> = {};
  const required: string[] = [];
  const usedKeys = new Set<string>();

  for (const field of fields) {
    let key = slugifyKey(field.label, field.id);
    let suffix = 2;
    while (usedKeys.has(key)) {
      key = `${slugifyKey(field.label, field.id)}_${suffix++}`;
    }
    usedKeys.add(key);

    if (field.required) required.push(key);

    if (field.type === "email") {
      properties[key] = {
        type: "string",
        format: "email",
        title: field.label,
        description: field.placeholder || undefined,
      };
    } else if (field.type === "select") {
      properties[key] = {
        type: "string",
        title: field.label,
        enum: field.options && field.options.length > 0 ? field.options : ["Option A", "Option B"],
        description: field.placeholder || undefined,
      };
    } else if (field.type === "toggle") {
      properties[key] = {
        type: "boolean",
        title: field.label,
        description: field.placeholder || undefined,
        default: false,
      };
    } else if (field.type === "rating") {
      properties[key] = {
        type: "integer",
        title: field.label,
        minimum: 1,
        maximum: field.maxRating ?? 5,
        description: field.placeholder || undefined,
      };
    } else {
      properties[key] = {
        type: "string",
        title: field.label,
        description: field.placeholder || undefined,
      };
    }
  }

  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title: "DynamicFormSubmission",
    type: "object",
    properties,
    required,
    additionalProperties: false,
  };
}

interface FieldCanvasItemProps {
  field: FormFieldSchema;
  index: number;
  total: number;
  isSelected: boolean;
  disabled: boolean;
  onSelect: () => void;
  onMove: (delta: -1 | 1) => void;
  onDelete: () => void;
}

function FieldCanvasItem({
  field,
  index,
  total,
  isSelected,
  disabled,
  onSelect,
  onMove,
  onDelete,
}: FieldCanvasItemProps) {
  const dragControls = useDragControls();
  const { spring } = useProMotion();
  const meta =
    PALETTE_ITEMS.find((p) => p.type === field.type) ?? PALETTE_ITEMS[0];
  const Icon = meta.Icon;

  return (
    <Reorder.Item
      value={field}
      dragListener={false}
      dragControls={dragControls}
      transition={spring}
      onClick={onSelect}
      className={`group relative flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-2.5 transition ${
        isSelected
          ? "border-[var(--accent)] bg-[var(--accent-soft)]/35 shadow-sm"
          : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-hi)]"
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <button
          type="button"
          onPointerDown={(e) => {
            if (disabled) return;
            e.preventDefault();
            dragControls.start(e);
          }}
          aria-label={`Drag to reorder ${field.label}`}
          className="flex h-7 w-5 shrink-0 cursor-grab touch-none items-center justify-center rounded text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)] active:cursor-grabbing"
        >
          <GripVertical size={13} />
        </button>

        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] text-[var(--accent)]">
          <Icon size={13} />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[12px] font-semibold text-[var(--fg)]">
              {field.label || "Untitled Field"}
            </span>
            {field.required && (
              <span className="shrink-0 rounded bg-[var(--accent-soft)] px-1 py-0.5 font-mono text-[9px] font-bold text-[var(--accent)]">
                REQ
              </span>
            )}
          </div>
          <p className="truncate text-[10.5px] text-[var(--muted)]">
            {meta.label} · {field.placeholder || "No placeholder"}
          </p>
        </div>
      </div>

      {/* Reorder & Delete Controls */}
      <div
        className="flex shrink-0 items-center gap-0.5"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={disabled || index === 0}
          onClick={() => onMove(-1)}
          aria-label={`Move ${field.label} up`}
          className="rounded-md p-1 text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--fg)] disabled:opacity-30"
        >
          <ArrowUp size={12} />
        </button>
        <button
          type="button"
          disabled={disabled || index === total - 1}
          onClick={() => onMove(1)}
          aria-label={`Move ${field.label} down`}
          className="rounded-md p-1 text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--fg)] disabled:opacity-30"
        >
          <ArrowDown size={12} />
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onDelete}
          aria-label={`Delete ${field.label}`}
          className="rounded-md p-1 text-[var(--muted)] transition hover:bg-red-500/10 hover:text-red-400"
        >
          <Trash2 size={12} />
        </button>
      </div>
    </Reorder.Item>
  );
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ProDndFormArchitect({
  title = "Form Schema Architect",
  fields,
  defaultFields = DEFAULT_FORM_FIELDS,
  onFieldsChange,
  mode,
  defaultMode = "builder",
  onModeChange,
  onPreviewSubmit,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProDndFormArchitectProps) {
  const uid = useId();
  const { snappy, reduced } = useProMotion();

  const [items, setItems] = useControllable<FormFieldSchema[]>(
    fields,
    defaultFields,
    onFieldsChange,
  );
  const [activeMode, setActiveMode] = useControllable<FormArchitectMode>(
    mode,
    defaultMode,
    onModeChange,
  );

  const [selectedId, setSelectedId] = useState<string | null>(
    defaultFields[0]?.id ?? null,
  );
  const [seq, setSeq] = useState(10);
  const [copiedSchema, setCopiedSchema] = useState(false);

  // Live Preview interactive values, errors, and submission state
  const [previewValues, setPreviewValues] = useState<
    Record<string, string | boolean | number>
  >({
    "fld-plan": "US East (iad1)",
    "fld-toggle": true,
    "fld-rating": 4,
  });
  const [previewErrors, setPreviewErrors] = useState<Record<string, string>>(
    {},
  );
  const [submittedPayload, setSubmittedPayload] = useState<Record<
    string,
    string | boolean | number
  > | null>(null);

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const selectedField = useMemo(() => {
    if (items.length === 0) return null;
    return items.find((f) => f.id === selectedId) ?? items[0];
  }, [items, selectedId]);

  const jsonSchemaString = useMemo(
    () => JSON.stringify(buildJsonSchema(items), null, 2),
    [items],
  );

  const handleAddField = useCallback(
    (type: FormFieldType) => {
      if (disabled) return;
      const spec =
        PALETTE_ITEMS.find((p) => p.type === type) ?? PALETTE_ITEMS[0];
      const newId = `fld-${type}-${seq}`;
      setSeq((n) => n + 1);
      const created: FormFieldSchema = {
        id: newId,
        type,
        label: spec.defaultLabel,
        placeholder: spec.defaultPlaceholder,
        required: type === "email" || type === "text",
        options:
          type === "select" ? ["Starter", "Pro", "Enterprise"] : undefined,
        maxRating: type === "rating" ? 5 : undefined,
      };
      setItems((prev) => [...prev, created]);
      setSelectedId(newId);
      setActiveMode("builder");
    },
    [disabled, seq, setActiveMode, setItems],
  );

  const handleMoveField = useCallback(
    (index: number, delta: -1 | 1) => {
      if (disabled) return;
      setItems((prev) => {
        const nextIndex = index + delta;
        if (nextIndex < 0 || nextIndex >= prev.length) return prev;
        const clone = [...prev];
        const [moved] = clone.splice(index, 1);
        clone.splice(nextIndex, 0, moved);
        return clone;
      });
    },
    [disabled, setItems],
  );

  const handleDeleteField = useCallback(
    (id: string) => {
      if (disabled) return;
      setItems((prev) => prev.filter((f) => f.id !== id));
      setSelectedId((prev) => (prev === id ? null : prev));
    },
    [disabled, setItems],
  );

  const updateSelectedField = useCallback(
    (patch: Partial<FormFieldSchema>) => {
      if (disabled || !selectedField) return;
      const targetId = selectedField.id;
      setItems((prev) =>
        prev.map((f) => (f.id === targetId ? { ...f, ...patch } : f)),
      );
    },
    [disabled, selectedField, setItems],
  );

  const handleCopySchema = useCallback(() => {
    if (disabled) return;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(jsonSchemaString);
    }
    setCopiedSchema(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedSchema(false), 1600);
  }, [disabled, jsonSchemaString]);

  const setFieldValue = useCallback(
    (id: string, val: string | boolean | number) => {
      setPreviewValues((prev) => ({ ...prev, [id]: val }));
      setPreviewErrors((prev) => {
        if (!prev[id]) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      setSubmittedPayload(null);
    },
    [],
  );

  const handlePreviewSubmit = useCallback(
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (disabled) return;
      const nextErrors: Record<string, string> = {};
      const payload: Record<string, string | boolean | number> = {};

      for (const field of items) {
        const rawVal = previewValues[field.id];
        const key = slugifyKey(field.label, field.id);

        if (field.type === "toggle") {
          const boolVal = Boolean(rawVal);
          if (field.required && !boolVal) {
            nextErrors[field.id] = "This confirmation is required.";
          }
          payload[key] = boolVal;
        } else if (field.type === "rating") {
          const numVal = typeof rawVal === "number" ? rawVal : 0;
          if (field.required && numVal < 1) {
            nextErrors[field.id] = "Select at least 1 star.";
          }
          payload[key] = numVal;
        } else {
          const strVal = typeof rawVal === "string" ? rawVal.trim() : "";
          if (field.required && !strVal) {
            nextErrors[field.id] = `${field.label || "Field"} is required.`;
          } else if (
            field.type === "email" &&
            strVal &&
            !EMAIL_REGEX.test(strVal)
          ) {
            nextErrors[field.id] = "Enter a valid email address.";
          }
          payload[key] = strVal;
        }
      }

      setPreviewErrors(nextErrors);
      if (Object.keys(nextErrors).length === 0) {
        setSubmittedPayload(payload);
        onPreviewSubmit?.(payload);
      } else {
        setSubmittedPayload(null);
      }
    },
    [disabled, items, onPreviewSubmit, previewValues],
  );

  if (state !== "ready") {
    return (
      <ProShell className={className}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Loading form studio"
              : state === "empty"
                ? "Empty form schema"
                : "Form architect failed to load"
          }
          detail={
            state === "empty"
              ? "Add fields from the palette to generate a live form and JSON Schema."
              : state === "error"
                ? "Schema serializer encountered an unexpected state."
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
      {/* Top Mode Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
            <Layers size={13} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </p>
            <p className="truncate font-mono text-[10px] text-[var(--muted)]">
              {items.length} {items.length === 1 ? "field" : "fields"} ·{" "}
              {items.filter((f) => f.required).length} required
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Form studio mode"
          className="flex items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5"
        >
          {(
            [
              { id: "builder", label: "Builder", Icon: Sliders },
              { id: "preview", label: "Live Preview", Icon: Eye },
              { id: "schema", label: "JSON Schema", Icon: Code2 },
            ] as const
          ).map(({ id, label, Icon }) => {
            const isSelected = activeMode === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveMode(id)}
                className={`relative inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-semibold transition ${
                  isSelected
                    ? "text-[var(--accent-fg)]"
                    : "text-[var(--muted)] hover:text-[var(--fg)]"
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId={`${uid}-form-mode-pill`}
                    transition={snappy}
                    className="absolute inset-0 rounded-md bg-[var(--accent)]"
                  />
                )}
                <Icon size={11} className="relative z-10 shrink-0" />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode Content */}
      <AnimatePresence mode="wait" initial={false}>
        {activeMode === "builder" && (
          <motion.div
            key="mode-builder"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={snappy}
            className="flex flex-col"
          >
            {/* Field Type Palette */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5">
              <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                Add field
              </span>
              {PALETTE_ITEMS.map(({ type, label, Icon }) => (
                <motion.button
                  key={type}
                  type="button"
                  whileTap={reduced ? undefined : { scale: 0.95 }}
                  onClick={() => handleAddField(type)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-medium text-[var(--fg-2)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <Icon size={11} />
                  <span>{label}</span>
                </motion.button>
              ))}
            </div>

            {/* Canvas + Inline Property Inspector */}
            <div className="grid grid-cols-1 gap-3 p-3.5 @xl:grid-cols-[minmax(0,1.2fr)_220px]">
              {/* Draggable Reorder Canvas */}
              <div className="min-w-0">
                {items.length > 0 ? (
                  <Reorder.Group
                    axis="y"
                    values={items}
                    onReorder={(reordered) => setItems(reordered)}
                    className="space-y-2"
                  >
                    {items.map((field, index) => (
                      <FieldCanvasItem
                        key={field.id}
                        field={field}
                        index={index}
                        total={items.length}
                        isSelected={selectedField?.id === field.id}
                        disabled={disabled}
                        onSelect={() => setSelectedId(field.id)}
                        onMove={(delta) => handleMoveField(index, delta)}
                        onDelete={() => handleDeleteField(field.id)}
                      />
                    ))}
                  </Reorder.Group>
                ) : (
                  <div className="flex min-h-[140px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-hi)] bg-[var(--surface-2)]/50 p-4 text-center">
                    <p className="text-[12px] font-medium text-[var(--fg)]">
                      No fields on canvas
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--muted)]">
                      Click any type above to append your first field.
                    </p>
                  </div>
                )}
              </div>

              {/* Property Inspector Panel */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/70 p-3">
                <div className="mb-2.5 flex items-center justify-between border-b border-[var(--border)] pb-2">
                  <span className="text-[11px] font-semibold text-[var(--fg)]">
                    Field Inspector
                  </span>
                  {selectedField && (
                    <span className="rounded bg-[var(--surface-3)] px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[var(--muted)]">
                      {selectedField.type}
                    </span>
                  )}
                </div>

                {selectedField ? (
                  <div className="space-y-2.5">
                    <div>
                      <label
                        htmlFor={`${uid}-inspector-label`}
                        className="mb-1 block text-[10.5px] font-medium text-[var(--muted)]"
                      >
                        Label
                      </label>
                      <input
                        id={`${uid}-inspector-label`}
                        type="text"
                        value={selectedField.label}
                        onChange={(e) =>
                          updateSelectedField({ label: e.target.value })
                        }
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11.5px] text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`${uid}-inspector-placeholder`}
                        className="mb-1 block text-[10.5px] font-medium text-[var(--muted)]"
                      >
                        {selectedField.type === "toggle" ||
                        selectedField.type === "rating"
                          ? "Helper Copy"
                          : "Placeholder"}
                      </label>
                      <input
                        id={`${uid}-inspector-placeholder`}
                        type="text"
                        value={selectedField.placeholder}
                        onChange={(e) =>
                          updateSelectedField({ placeholder: e.target.value })
                        }
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11.5px] text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    {selectedField.type === "select" && (
                      <div>
                        <label
                          htmlFor={`${uid}-inspector-options`}
                          className="mb-1 block text-[10.5px] font-medium text-[var(--muted)]"
                        >
                          Options (comma-separated)
                        </label>
                        <input
                          id={`${uid}-inspector-options`}
                          type="text"
                          value={(selectedField.options ?? []).join(", ")}
                          onChange={(e) =>
                            updateSelectedField({
                              options: e.target.value
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
                        />
                      </div>
                    )}

                    {/* Required Switch */}
                    <div className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2">
                      <div>
                        <p className="text-[11px] font-medium text-[var(--fg)]">
                          Required
                        </p>
                        <p className="text-[9.5px] text-[var(--muted)]">
                          Enforce on submit
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={selectedField.required}
                        aria-label="Toggle required field"
                        onClick={() =>
                          updateSelectedField({
                            required: !selectedField.required,
                          })
                        }
                        className={`relative flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
                          selectedField.required
                            ? "bg-[var(--accent)]"
                            : "bg-[var(--surface-3)]"
                        }`}
                      >
                        <motion.span
                          layout
                          transition={snappy}
                          className={`h-4 w-4 rounded-full bg-white shadow-sm ${
                            selectedField.required ? "ml-auto" : "mr-auto"
                          }`}
                        />
                      </button>
                    </div>

                    <div className="rounded-lg bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[10px] text-[var(--muted)]">
                      key:{" "}
                      <span className="text-[var(--fg-2)]">
                        {slugifyKey(selectedField.label, selectedField.id)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-[var(--muted)]">
                    Select a field on the canvas to edit its properties.
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {activeMode === "preview" && (
          <motion.div
            key="mode-preview"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={snappy}
            className="p-3.5"
          >
            {items.length === 0 ? (
              <div className="flex min-h-[160px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-hi)] bg-[var(--surface-2)]/50 p-4 text-center">
                <p className="text-[12px] font-semibold text-[var(--fg)]">
                  No fields to preview
                </p>
                <p className="text-[11px] text-[var(--muted)]">
                  Switch back to Builder to add form inputs.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveMode("builder")}
                  className="mt-1 rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-fg)]"
                >
                  Open Builder
                </button>
              </div>
            ) : (
            <form onSubmit={handlePreviewSubmit} noValidate className="space-y-3">
              {items.map((field) => {
                const fieldError = previewErrors[field.id];
                const rawVal = previewValues[field.id];

                return (
                  <div key={field.id} className="space-y-1">
                    {field.type !== "toggle" && (
                      <label
                        htmlFor={`${uid}-pv-${field.id}`}
                        className="flex items-center gap-1 text-[11.5px] font-medium text-[var(--fg)]"
                      >
                        <span>{field.label}</span>
                        {field.required && (
                          <span className="text-[var(--accent)]">*</span>
                        )}
                      </label>
                    )}

                    {(field.type === "text" || field.type === "email") && (
                      <input
                        id={`${uid}-pv-${field.id}`}
                        type={field.type}
                        value={typeof rawVal === "string" ? rawVal : ""}
                        onChange={(e) => setFieldValue(field.id, e.target.value)}
                        placeholder={field.placeholder}
                        aria-invalid={Boolean(fieldError)}
                        className={`w-full rounded-lg border bg-[var(--surface-2)] px-3 py-2 text-[12px] text-[var(--fg)] placeholder:text-[var(--muted)] focus:outline-none ${
                          fieldError
                            ? "border-red-500/70"
                            : "border-[var(--border)] focus:border-[var(--accent)]"
                        }`}
                      />
                    )}

                    {field.type === "select" && (
                      <select
                        id={`${uid}-pv-${field.id}`}
                        value={typeof rawVal === "string" ? rawVal : ""}
                        onChange={(e) => setFieldValue(field.id, e.target.value)}
                        aria-invalid={Boolean(fieldError)}
                        className={`w-full rounded-lg border bg-[var(--surface-2)] px-3 py-2 text-[12px] text-[var(--fg)] focus:outline-none ${
                          fieldError
                            ? "border-red-500/70"
                            : "border-[var(--border)] focus:border-[var(--accent)]"
                        }`}
                      >
                        <option value="">
                          {field.placeholder || "Select an option"}
                        </option>
                        {(field.options ?? []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    )}

                    {field.type === "toggle" && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="text-[12px] font-medium text-[var(--fg)]">
                            {field.label}
                            {field.required && (
                              <span className="ml-1 text-[var(--accent)]">*</span>
                            )}
                          </p>
                          {field.placeholder && (
                            <p className="text-[10.5px] text-[var(--muted)]">
                              {field.placeholder}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={Boolean(rawVal)}
                          aria-label={field.label}
                          onClick={() => setFieldValue(field.id, !rawVal)}
                          className={`relative flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                            rawVal
                              ? "bg-[var(--accent)]"
                              : "bg-[var(--surface-3)]"
                          }`}
                        >
                          <motion.span
                            layout
                            transition={snappy}
                            className={`h-4 w-4 rounded-full bg-white shadow-sm ${
                              rawVal ? "ml-auto" : "mr-auto"
                            }`}
                          />
                        </button>
                      </div>
                    )}

                    {field.type === "rating" && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2">
                        <div
                          role="radiogroup"
                          aria-label={field.label}
                          className="flex items-center gap-1"
                        >
                          {Array.from(
                            { length: field.maxRating ?? 5 },
                            (_, idx) => {
                              const starVal = idx + 1;
                              const currentRating =
                                typeof rawVal === "number" ? rawVal : 0;
                              const filled = starVal <= currentRating;
                              return (
                                <button
                                  key={starVal}
                                  type="button"
                                  role="radio"
                                  aria-checked={currentRating === starVal}
                                  aria-label={`${starVal} of ${field.maxRating ?? 5} stars`}
                                  onClick={() => setFieldValue(field.id, starVal)}
                                  className="rounded p-1 transition hover:scale-110"
                                >
                                  <Star
                                    size={16}
                                    className={
                                      filled
                                        ? "fill-[var(--accent)] text-[var(--accent)]"
                                        : "text-[var(--muted)]"
                                    }
                                  />
                                </button>
                              );
                            },
                          )}
                        </div>
                        <span className="font-mono text-[10.5px] text-[var(--muted)]">
                          {typeof rawVal === "number" && rawVal > 0
                            ? `${rawVal} / ${field.maxRating ?? 5}`
                            : field.placeholder}
                        </span>
                      </div>
                    )}

                    {fieldError && (
                      <p role="alert" className="text-[10.5px] text-red-400">
                        {fieldError}
                      </p>
                    )}
                  </div>
                );
              })}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewValues({});
                    setPreviewErrors({});
                    setSubmittedPayload(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)]"
                >
                  <RotateCcw size={11} />
                  Reset
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-[11.5px] font-semibold text-[var(--accent-fg)] shadow-sm transition hover:brightness-110"
                >
                  <CheckCircle2 size={12} />
                  Validate &amp; Submit
                </button>
              </div>
            </form>
            )}

            <AnimatePresence>
              {submittedPayload && (
                <motion.div
                  initial={reduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={snappy}
                  className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3"
                >
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold text-emerald-500">
                    <CheckCircle2 size={13} />
                    <span>Validated payload submitted</span>
                  </div>
                  <pre className="overflow-x-auto font-mono text-[10.5px] text-[var(--fg-2)]">
                    <code>{JSON.stringify(submittedPayload, null, 2)}</code>
                  </pre>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {activeMode === "schema" && (
          <motion.div
            key="mode-schema"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={snappy}
            className="flex flex-col"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3.5 py-2">
              <span className="font-mono text-[10.5px] text-[var(--muted)]">
                JSON Schema Draft 2020-12
              </span>
              <button
                type="button"
                onClick={handleCopySchema}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
              >
                {copiedSchema ? (
                  <>
                    <Check size={11} className="text-emerald-500" />
                    <span className="text-emerald-500">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={11} />
                    <span>Copy Schema</span>
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-[300px] overflow-auto bg-[var(--surface-2)]/70 p-3.5 font-mono text-[11px] leading-relaxed text-[var(--fg-2)]">
              <code>{jsonSchemaString}</code>
            </pre>
          </motion.div>
        )}
      </AnimatePresence>
    </ProShell>
  );
}

export default ProDndFormArchitect;
