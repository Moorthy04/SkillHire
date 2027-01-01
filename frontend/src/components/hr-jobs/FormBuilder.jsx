import clsx from "clsx";
import {
  AlignLeft,
  AtSign,
  Calendar,
  CheckSquare,
  ChevronDown,
  CircleDot,
  Copy,
  GripVertical,
  Hash,
  Link2,
  ListChecks,
  Paperclip,
  Phone,
  Plus,
  Trash2,
  Type,
} from "lucide-react";
import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { useState } from "react";

import { Button, IconButton, Input, Select, Switch, TagInput } from "@/components/ui";

export const FIELD_TYPES = [
  { value: "text", label: "Short text", icon: <Type className="size-4" /> },
  { value: "textarea", label: "Long text", icon: <AlignLeft className="size-4" /> },
  { value: "number", label: "Number", icon: <Hash className="size-4" /> },
  { value: "email", label: "Email", icon: <AtSign className="size-4" /> },
  { value: "phone", label: "Phone", icon: <Phone className="size-4" /> },
  { value: "url", label: "Link", icon: <Link2 className="size-4" /> },
  { value: "date", label: "Date", icon: <Calendar className="size-4" /> },
  { value: "select", label: "Single choice", icon: <CircleDot className="size-4" /> },
  { value: "multiselect", label: "Multiple choice", icon: <ListChecks className="size-4" /> },
  { value: "checkbox", label: "Yes / No", icon: <CheckSquare className="size-4" /> },
  { value: "file", label: "File upload", icon: <Paperclip className="size-4" /> },
];

const SUGGESTED = [
  {
    label: "Notice period",
    field_type: "select",
    required: true,
    options: ["Immediate", "15 days", "30 days", "60 days", "90 days"],
    help_text: "",
  },
  { label: "Current CTC", field_type: "number", required: false, options: [], help_text: "Annual, in INR" },
  { label: "Expected CTC", field_type: "number", required: false, options: [], help_text: "Annual, in INR" },
  { label: "Willing to relocate?", field_type: "checkbox", required: true, options: [], help_text: "" },
  { label: "Portfolio or work sample", field_type: "url", required: false, options: [], help_text: "" },
  { label: "Why do you want to join us?", field_type: "textarea", required: false, options: [], help_text: "" },
];

export const uid = () => Math.random().toString(36).slice(2, 10);

export function toDraftFields(fields) {
  return [...fields].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((f) => ({ ...f, _uid: uid() }));
}

export function fromDraftFields(fields) {
  return fields.map(({ _uid, id: _id, ...f }, order) => ({
    ...f,
    order,
    options: f.field_type === "select" || f.field_type === "multiselect" ? f.options : [],
  }));
}

export function FormBuilder({ value, onChange, error }) {
  const [openId, setOpenId] = useState(null);
  const add = (field) => {
    const next = {
      _uid: uid(),
      key: "",
      label: field?.label ?? "",
      field_type: field?.field_type ?? "text",
      required: field?.required ?? true,
      options: field?.options ?? [],
      help_text: field?.help_text ?? "",
    };
    onChange([...value, next]);
    setOpenId(next._uid);
  };
  const update = (id, patch) => onChange(value.map((f) => (f._uid === id ? { ...f, ...patch } : f)));
  const remove = (id) => onChange(value.filter((f) => f._uid !== id));
  const duplicate = (field) => {
    const copy = { ...field, _uid: uid(), key: "", label: `${field.label} (copy)` };
    const index = value.findIndex((f) => f._uid === field._uid);
    onChange([...value.slice(0, index + 1), copy, ...value.slice(index + 1)]);
    setOpenId(copy._uid);
  };
  const unused = SUGGESTED.filter((s) => !value.some((f) => f.label.toLowerCase() === s.label.toLowerCase()));

  return (
    <div>
      <div className="mb-4 rounded-2xl bg-fill/60 p-4 text-[14px] text-ink-2">
        Every application already includes the candidate's profile, resume and GitHub link. Add only what's specific to
        this role.
      </div>
      {error && <p className="mb-3 text-[13px] text-danger">{error}</p>}
      <Reorder.Group axis="y" values={value} onReorder={onChange} className="space-y-3">
        {value.map((field) => (
          <FieldRow
            key={field._uid}
            field={field}
            open={openId === field._uid}
            onToggle={() => setOpenId(openId === field._uid ? null : field._uid)}
            onChange={(patch) => update(field._uid, patch)}
            onRemove={() => remove(field._uid)}
            onDuplicate={() => duplicate(field)}
          />
        ))}
      </Reorder.Group>
      {value.length === 0 && (
        <div className="rounded-2xl border border-dashed border-field/50 px-6 py-10 text-center">
          <p className="text-headline">No extra questions</p>
          <p className="mt-1 text-[14px] text-ink-2">
            Candidates will apply with their profile alone. Add a question or start from a suggestion.
          </p>
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => add()}>
          Add question
        </Button>
        {unused.slice(0, 4).map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => add(s)}
            className="h-8 rounded-full border border-hairline px-3 text-[13px] text-ink-2 transition-colors hover:bg-fill hover:text-ink"
          >
            + {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function FieldRow({ field, open, onToggle, onChange, onRemove, onDuplicate }) {
  const controls = useDragControls();
  const type = FIELD_TYPES.find((t) => t.value === field.field_type) ?? FIELD_TYPES[0];
  const choices = field.field_type === "select" || field.field_type === "multiselect";
  return (
    <Reorder.Item
      value={field}
      dragListener={false}
      dragControls={controls}
      className="rounded-2xl border border-hairline bg-surface"
      whileDrag={{ scale: 1.01, boxShadow: "var(--shadow-float)" }}
    >
      <div className="flex items-center gap-2 px-3 py-2.5">
        <button
          type="button"
          onPointerDown={(e) => controls.start(e)}
          className="grid size-8 cursor-grab touch-none place-items-center rounded-lg text-ink-3 hover:bg-fill active:cursor-grabbing"
          aria-label="Drag to reorder"
        >
          <GripVertical className="size-4" />
        </button>
        <span className="grid size-8 place-items-center rounded-lg bg-accent-soft text-accent">{type.icon}</span>
        <button type="button" onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <span className="min-w-0">
            <span className={clsx("block truncate text-[15px] font-medium", !field.label && "text-ink-3")}>
              {field.label || "Untitled question"}
            </span>
            <span className="block text-[12px] text-ink-2">
              {type.label}
              {field.required ? " · Required" : " · Optional"}
            </span>
          </span>
          <ChevronDown
            className={clsx("ml-auto size-4 shrink-0 text-ink-3 transition-transform", open && "rotate-180")}
          />
        </button>
        <IconButton label="Duplicate" size="sm" onClick={onDuplicate}>
          <Copy className="size-4" />
        </IconButton>
        <IconButton label="Remove" size="sm" onClick={onRemove} className="hover:!text-danger">
          <Trash2 className="size-4" />
        </IconButton>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 40 }}
            className="overflow-hidden"
          >
            <div className="grid gap-4 border-t border-hairline p-4 sm:grid-cols-2">
              <Input
                label="Question"
                value={field.label}
                onChange={(e) => onChange({ label: e.target.value })}
                containerClassName="sm:col-span-2"
                required
              />
              <Select
                label="Answer type"
                value={field.field_type}
                onChange={(v) => onChange({ field_type: v })}
                options={FIELD_TYPES.map((t) => ({ value: t.value, label: t.label, icon: t.icon }))}
              />
              <Input
                label="Help text"
                value={field.help_text}
                onChange={(e) => onChange({ help_text: e.target.value })}
                hint="Shown under the field"
              />
              {choices && (
                <TagInput
                  className="sm:col-span-2"
                  label="Choices"
                  value={field.options}
                  onChange={(options) => onChange({ options })}
                  hint="Press Enter after each choice"
                />
              )}
              <Switch
                className="sm:col-span-2"
                checked={field.required}
                onChange={(required) => onChange({ required })}
                label="Required"
                description="Candidates can't submit without answering"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  );
}
