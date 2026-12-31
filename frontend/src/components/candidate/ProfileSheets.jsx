import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BriefcaseBusiness, ChevronRight, Link2, Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { normalizeUrl, platformOf, SUGGESTED, toUrl } from "@/components/candidate/platforms";
import { ACHIEVEMENT_KINDS, BrandTile, FeaturedPreview } from "@/components/candidate/ProfileSections";
import { errorsFrom, FormSheet } from "@/components/profile";
import {
  Button,
  Checkbox,
  FileDrop,
  IconButton,
  Input,
  Modal,
  OrgLogo,
  Segmented,
  Select,
  TagInput,
  Textarea,
} from "@/components/ui";
import { api, errorMessage, toFormData } from "@/lib/api";
import { byRecency, isPresent, parseMonth } from "@/lib/format";

/* The sheets that edit a candidate's profile. Each opens fresh from the saved profile and saves only its part. */

const SKILL_SUGGESTIONS = [
  "Python", "JavaScript", "TypeScript", "React", "Node.js", "Django", "Java", "Spring Boot", "C++", "C", "Go",
  "SQL", "PostgreSQL", "MongoDB", "AWS", "Docker", "Kubernetes", "Git", "HTML", "CSS", "Tailwind CSS",
  "Machine Learning", "Data Structures", "Algorithms", "Figma", "Flutter", "Kotlin", "Swift", "Linux", "REST APIs",
];

export const MAX_LINKS = 12;
export const MAX_FEATURED = 8;

/** Saves part of the profile, then closes the sheet. */
function useSaveProfile(onDone) {
  const qc = useQueryClient();
  const [errors, setErrors] = useState({});
  const mutation = useMutation({
    mutationFn: (payload) => api.patch("/profile/", payload),
    onSuccess: (saved) => {
      qc.setQueryData(["candidate", "profile"], saved);
      qc.invalidateQueries({ queryKey: ["me"] });
      qc.invalidateQueries({ queryKey: ["jobs"] });
      toast.success("Saved");
      onDone();
    },
    onError: (e) => {
      setErrors(errorsFrom(e));
      toast.error(errorMessage(e));
    },
  });
  const clear = (key) => setErrors(({ [key]: _, ...rest }) => rest);
  return { save: mutation.mutate, saving: mutation.isPending, errors, setErrors, clear };
}

/** A draft object with a setter that also clears the field's error. */
function useDraft(initial, clear) {
  const [draft, setDraft] = useState(initial);
  const set = (key, value) => {
    setDraft((d) => ({ ...d, [key]: value }));
    clear(key);
  };
  return [draft, set];
}

function RemoveButton({ onClick, saving }) {
  return (
    <Button variant="danger-soft" disabled={saving} onClick={onClick}>
      Remove
    </Button>
  );
}

/* ------------------------------------------------------------------ basics */

/** A grouped row, like a row in Settings: a label, the current value and a way in. */
function SettingsRow({ label, value, placeholder, onClick, media }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-fill focus-ring"
    >
      {media}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium">{label}</span>
        <span className={value ? "block truncate text-[13px] text-ink-2" : "block text-[13px] text-accent"}>
          {value || placeholder}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink-3" />
    </button>
  );
}

export function BasicsSheet({ open, profile, onClose, onSwitch }) {
  const { save, saving, errors, clear } = useSaveProfile(onClose);
  const [draft, set] = useDraft(
    () => ({
      first_name: profile.user.first_name,
      last_name: profile.user.last_name,
      headline: profile.headline,
      location: profile.location,
      phone: profile.user.phone,
      experience_years: String(Number(profile.experience_years)),
    }),
    clear,
  );
  const field = (key) => ({ value: draft[key], error: errors[key], onChange: (e) => set(key, e.target.value) });
  const currentIndex = profile.experience.findIndex((e) => isPresent(e.end) && e.company);
  const current = profile.experience[currentIndex];
  const linkNames = profile.links.map((url) => platformOf(url).name);

  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title="Edit profile"
      saving={saving}
      onSave={() => save({ ...draft, experience_years: draft.experience_years || "0" })}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="First name" required autoComplete="given-name" {...field("first_name")} />
        <Input label="Last name" autoComplete="family-name" {...field("last_name")} />
        <Input
          label="Headline"
          maxLength={160}
          hint="One line about you, like “Backend engineer who loves calm systems”"
          containerClassName="sm:col-span-2"
          {...field("headline")}
        />
        <Input label="City" autoComplete="address-level2" {...field("location")} />
        <Input label="Phone" type="tel" autoComplete="tel" {...field("phone")} />
        <Input label="Years of experience" type="number" min={0} step={0.5} {...field("experience_years")} />
      </div>

      <div className="mt-7 divide-y divide-hairline overflow-hidden rounded-2xl ring-1 ring-hairline">
        <SettingsRow
          label="Where you work"
          value={current && `${current.title} at ${current.company}`}
          placeholder="Add your current role"
          media={
            current ? (
              <OrgLogo name={current.company} size={32} />
            ) : (
              <BrandTile brand="var(--ink)" icon={BriefcaseBusiness} size={32} />
            )
          }
          onClick={() => onSwitch("experience", currentIndex, { current: true })}
        />
        <SettingsRow
          label="Links"
          value={linkNames.length > 3 ? `${linkNames.slice(0, 3).join(", ")} and ${linkNames.length - 3} more` : linkNames.join(", ")}
          placeholder="Add GitHub, LinkedIn, LeetCode and more"
          media={<BrandTile brand="var(--accent)" icon={Link2} size={32} />}
          onClick={() => onSwitch("links")}
        />
      </div>
    </FormSheet>
  );
}

export function AboutSheet({ open, profile, onClose }) {
  const [about, setAbout] = useState(profile.about);
  const { save, saving, errors } = useSaveProfile(onClose);
  return (
    <FormSheet open={open} onClose={onClose} title="About" saving={saving} onSave={() => save({ about })}>
      <Textarea
        label="About you"
        value={about}
        error={errors.about}
        onChange={(e) => setAbout(e.target.value)}
        minRows={7}
        hint="What you do, what you're great at and what you're looking for next."
      />
    </FormSheet>
  );
}

export function SkillsSheet({ open, profile, onClose }) {
  const [skills, setSkills] = useState(profile.skills);
  const { save, saving, errors } = useSaveProfile(onClose);
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title="Skills"
      description="The ones you'd be happy to be tested on."
      saving={saving}
      onSave={() => save({ skills })}
    >
      <TagInput
        label="Skills"
        value={skills}
        onChange={setSkills}
        suggestions={SKILL_SUGGESTIONS}
        error={errors.skills}
        hint="Press Return after each one"
      />
    </FormSheet>
  );
}

/* ------------------------------------------------------------------ links */

const EXAMPLES = {
  github: "github.com/yourname",
  linkedin: "linkedin.com/in/yourname",
  leetcode: "leetcode.com/u/yourname",
};

let rowSeq = 0;
const linkRow = (value = "", want = null) => ({ id: (rowSeq += 1), value, want });

/** The platform's own mark at the start of a link field, tinted once the link is recognised. */
function LinkMark({ platform }) {
  const Icon = platform.icon;
  return (
    <span className="brand-mark grid size-5 place-items-center" style={{ "--brand": platform.brand }}>
      <Icon className="size-[18px]" />
    </span>
  );
}

export function LinksSheet({ open, profile, onClose }) {
  const { save, saving, errors, setErrors } = useSaveProfile(onClose);
  const [rows, setRows] = useState(() =>
    profile.links.length ? profile.links.map((url) => linkRow(url)) : SUGGESTED.map((p) => linkRow("", p)),
  );
  const [focusId, setFocusId] = useState(null);

  const update = (id, value) => {
    setRows((list) => list.map((r) => (r.id === id ? { ...r, value } : r)));
    setErrors(({ [id]: _, ...rest }) => rest);
  };
  const add = (want) => {
    const row = linkRow("", want);
    setRows((list) => [...list, row]);
    setFocusId(row.id);
  };
  const remove = (id) => setRows((list) => list.filter((r) => r.id !== id));

  const taken = new Set(rows.map((r) => (r.value.trim() ? platformOf(r.value).id : r.want?.id)).filter(Boolean));
  const missing = SUGGESTED.filter((p) => !taken.has(p.id));

  const submit = () => {
    const problems = {};
    for (const r of rows) if (r.value.trim() && !toUrl(r.value)) problems[r.id] = "This isn't a web address.";
    if (Object.keys(problems).length) return setErrors(problems);
    save({ links: rows.map((r) => r.value.trim()).filter(Boolean).map(normalizeUrl) });
  };

  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title="Links"
      description="Paste a profile link from any site. We'll recognise it."
      saving={saving}
      onSave={submit}
    >
      <ul className="space-y-4">
        {rows.map((row) => {
          const known = row.value.trim() && toUrl(row.value) ? platformOf(row.value) : null;
          const platform = known ?? row.want ?? platformOf("");
          const label = known ? known.name : row.want ? row.want.name : "Website or profile";
          return (
            <li key={row.id}>
              <Input
                label={label}
                type="url"
                inputMode="url"
                autoComplete="url"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus={row.id === focusId}
                value={row.value}
                error={errors[row.id]}
                hint={!row.value && row.want ? `Like ${EXAMPLES[row.want.id]}` : undefined}
                onChange={(e) => update(row.id, e.target.value)}
                leading={<LinkMark platform={platform} />}
                trailing={
                  <IconButton label={`Remove ${label}`} size="sm" onClick={() => remove(row.id)}>
                    <X className="size-4" />
                  </IconButton>
                }
              />
            </li>
          );
        })}
      </ul>

      {rows.length < MAX_LINKS && (
        <div className="mt-5 flex flex-wrap gap-2">
          {missing.map((p) => (
            <AddChip key={p.id} onClick={() => add(p)}>
              {p.name}
            </AddChip>
          ))}
          <AddChip onClick={() => add(null)}>{missing.length ? "Another link" : "Add a link"}</AddChip>
        </div>
      )}
      <p className="mt-5 text-[13px] leading-[1.45] text-ink-3">
        Works with GitHub, LinkedIn, LeetCode, HackerRank, CodeChef, Codeforces, Kaggle, Stack Overflow, Medium, X,
        YouTube, Behance, Dribbble and your own site.
      </p>
    </FormSheet>
  );
}

function AddChip({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-fill px-3.5 text-[13px] font-medium whitespace-nowrap transition-colors hover:bg-fill-2 focus-ring"
    >
      <Plus className="size-3.5" strokeWidth={2.5} />
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ featured */

/** A sensible title for a pasted link, so most people never type one: "pg-invoice-bench", "LeetCode profile". */
function suggestTitle(value) {
  const url = toUrl(value);
  if (!url) return "";
  const platform = platformOf(value);
  const parts = url.pathname.split("/").filter(Boolean);
  if (["github", "gitlab"].includes(platform.id) && parts.length >= 2) return decodeURIComponent(parts[1]);
  if (platform.id === "website") return url.hostname.replace(/^www\./, "");
  return `${platform.name} profile`;
}

export function FeaturedSheet({ open, profile, index, onClose }) {
  const item = index >= 0 ? profile.featured[index] : null;
  const { save, saving, errors, setErrors, clear } = useSaveProfile(onClose);
  const [draft, set] = useDraft(
    () => ({ url: item?.url ?? "", title: item?.title ?? "", summary: item?.summary ?? "", named: Boolean(item) }),
    clear,
  );

  const setUrl = (value) => {
    set("url", value);
    // Until someone types a title, keep suggesting one from the link.
    if (!draft.named) set("title", suggestTitle(value));
  };

  const submit = () => {
    const problems = {};
    if (!toUrl(draft.url)) problems.url = draft.url.trim() ? "This isn't a web address." : "Paste the link.";
    if (!draft.title.trim()) problems.title = "Give it a title.";
    if (Object.keys(problems).length) return setErrors(problems);
    const entry = { url: normalizeUrl(draft.url), title: draft.title.trim(), summary: draft.summary.trim() };
    save({ featured: item ? profile.featured.map((f, i) => (i === index ? entry : f)) : [...profile.featured, entry] });
  };

  const preview = toUrl(draft.url) && draft.title.trim();
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={item ? "Edit featured" : "Feature your work"}
      description={item ? undefined : "A project, a coding profile, a talk or an article."}
      saving={saving}
      onSave={submit}
      extra={
        item && (
          <RemoveButton saving={saving} onClick={() => save({ featured: profile.featured.filter((_, i) => i !== index) })} />
        )
      }
    >
      <div className="space-y-4">
        <Input
          label="Link"
          type="url"
          inputMode="url"
          autoCapitalize="none"
          spellCheck={false}
          value={draft.url}
          error={errors.url}
          onChange={(e) => setUrl(e.target.value)}
          leading={<LinkMark platform={platformOf(draft.url)} />}
        />
        <Input
          label="Title"
          maxLength={120}
          value={draft.title}
          error={errors.title}
          onChange={(e) => {
            set("title", e.target.value);
            set("named", true);
          }}
        />
        <Textarea
          label="Description"
          maxLength={300}
          value={draft.summary}
          onChange={(e) => set("summary", e.target.value)}
          minRows={2}
          hint="One or two lines on what it is and why it matters."
        />
      </div>
      <div className="mt-6">
        <p className="mb-3 px-1 text-[13px] font-medium text-ink-2">Preview</p>
        <div className="max-w-[280px]">
          {preview ? (
            <FeaturedPreview item={{ url: normalizeUrl(draft.url), title: draft.title, summary: draft.summary }} />
          ) : (
            <div className="grid h-[212px] place-items-center rounded-[20px] bg-fill/60 px-6 text-center text-[13px] text-ink-3">
              Paste a link to see how it looks.
            </div>
          )}
        </div>
      </div>
    </FormSheet>
  );
}

/* ------------------------------------------------------------------ achievements */

const KIND_COPY = {
  award: { title: "Like “Best final-year project”", issuer: "Awarded by" },
  certification: { title: "Like “AWS Solutions Architect – Associate”", issuer: "Issued by" },
  competition: { title: "Like “Winner, Smart India Hackathon”", issuer: "Organised by" },
  publication: { title: "The paper, article or talk", issuer: "Published by" },
  other: { title: undefined, issuer: "Organisation" },
};

export function AchievementSheet({ open, profile, index, onClose }) {
  const item = index >= 0 ? profile.achievements[index] : null;
  const { save, saving, errors, setErrors, clear } = useSaveProfile(onClose);
  const [draft, set] = useDraft(
    () => ({
      kind: item?.kind ?? "award",
      title: item?.title ?? "",
      issuer: item?.issuer ?? "",
      date: item?.date ?? "",
      url: item?.url ?? "",
      summary: item?.summary ?? "",
    }),
    clear,
  );
  const copy = KIND_COPY[draft.kind];

  const submit = () => {
    const problems = {};
    if (!draft.title.trim()) problems.title = "Add a title.";
    if (draft.url.trim() && !toUrl(draft.url)) problems.url = "This isn't a web address.";
    if (Object.keys(problems).length) return setErrors(problems);
    const entry = {
      kind: draft.kind,
      title: draft.title.trim(),
      issuer: draft.issuer.trim(),
      date: draft.date,
      url: draft.url.trim() ? normalizeUrl(draft.url) : "",
      summary: draft.summary.trim(),
    };
    const list = item ? profile.achievements.map((a, i) => (i === index ? entry : a)) : [...profile.achievements, entry];
    save({ achievements: list });
  };

  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={item ? "Edit achievement" : "Add an achievement"}
      saving={saving}
      onSave={submit}
      extra={
        item && (
          <RemoveButton
            saving={saving}
            onClick={() => save({ achievements: profile.achievements.filter((_, i) => i !== index) })}
          />
        )
      }
    >
      <Segmented
        value={draft.kind}
        onChange={(v) => set("kind", v)}
        options={Object.entries(ACHIEVEMENT_KINDS).map(([value, k]) => ({
          value,
          label: value === "other" ? "Other" : k.label,
        }))}
        className="mb-6"
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Title"
          maxLength={160}
          value={draft.title}
          error={errors.title}
          hint={copy.title}
          onChange={(e) => set("title", e.target.value)}
          containerClassName="sm:col-span-2"
        />
        <Input
          label={copy.issuer}
          maxLength={160}
          value={draft.issuer}
          onChange={(e) => set("issuer", e.target.value)}
          autoComplete="organization"
          containerClassName="sm:col-span-2"
        />
        <MonthYear
          label={draft.kind === "certification" ? "Issued" : "When"}
          names={[draft.kind === "certification" ? "Month issued" : "Month", "Year"]}
          value={draft.date}
          onChange={(v) => set("date", v)}
          className="sm:col-span-2"
        />
        <Input
          label={draft.kind === "certification" ? "Credential link" : "Link"}
          type="url"
          inputMode="url"
          autoCapitalize="none"
          spellCheck={false}
          value={draft.url}
          error={errors.url}
          onChange={(e) => set("url", e.target.value)}
          containerClassName="sm:col-span-2"
        />
        <Textarea
          label="Description"
          maxLength={1000}
          value={draft.summary}
          onChange={(e) => set("summary", e.target.value)}
          minRows={2}
          containerClassName="sm:col-span-2"
        />
      </div>
    </FormSheet>
  );
}

/* ------------------------------------------------------------------ résumé */

export function ResumeSheet({ open, profile, onClose }) {
  const qc = useQueryClient();
  const upload = useMutation({
    mutationFn: (file) => api.patch("/profile/", toFormData({ resume: file })),
    onSuccess: (saved) => {
      qc.setQueryData(["candidate", "profile"], saved);
      qc.invalidateQueries({ queryKey: ["me"] });
      qc.invalidateQueries({ queryKey: ["jobs"] });
      toast.success("Résumé uploaded");
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Résumé"
      description="Sent with every application, so keep it current."
      footer={
        <Button variant="secondary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <FileDrop
        label="Upload your résumé"
        hint={upload.isPending ? "Uploading…" : "PDF, DOC or DOCX · up to 10 MB"}
        accept=".pdf,.doc,.docx"
        existing={profile.resume}
        onFile={(f) => f && upload.mutate(f)}
        className="pb-2"
      />
    </Modal>
  );
}

/* ------------------------------------------------------------------ experience and education */

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
].map((label, i) => ({ value: i + 1, label }));

function yearOptions(latest) {
  const out = [];
  for (let y = latest; y >= 1970; y -= 1) out.push({ value: y, label: String(y) });
  return out;
}

/** Month and year as "2024-06", or just "2024" when no month is picked. */
function MonthYear({ label, names, value, onChange, error, className, latest = new Date().getFullYear() }) {
  const p = parseMonth(value) ?? { year: null, month: null };
  const emit = (year, month) => onChange(month ? `${year}-${String(month).padStart(2, "0")}` : String(year));
  const [monthName, yearName] = names ?? [`${label} month`, `${label} year`];
  return (
    <fieldset className={className ? `min-w-0 ${className}` : "min-w-0"}>
      <legend className="sr-only">{label}</legend>
      <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-3">
        <Select
          label={monthName}
          value={p.month}
          options={MONTHS}
          onChange={(m) => emit(p.year ?? new Date().getFullYear(), m)}
        />
        <Select label={yearName} value={p.year} options={yearOptions(latest)} onChange={(y) => emit(y, p.month)} />
      </div>
      {error && <p className="mt-1.5 px-4 text-[12px] text-danger">{error}</p>}
    </fieldset>
  );
}

function order(value) {
  const p = parseMonth(value);
  return p ? p.year * 12 + (p.month ?? 1) : null;
}

export function ExperienceSheet({ open, profile, index, options, onClose }) {
  const item = index >= 0 ? profile.experience[index] : null;
  const { save, saving, errors, setErrors, clear } = useSaveProfile(onClose);
  const [draft, set] = useDraft(
    () => ({
      company: item?.company ?? "",
      title: item?.title ?? "",
      start: item?.start ?? "",
      end: item && !isPresent(item.end) ? item.end : "",
      current: item ? isPresent(item.end) : Boolean(options?.current),
      summary: item?.summary ?? "",
    }),
    clear,
  );

  const submit = () => {
    const problems = {};
    if (!draft.company.trim()) problems.company = "Add the company.";
    if (!draft.title.trim()) problems.title = "Add your title.";
    if (!parseMonth(draft.start)) problems.start = "Pick when you started.";
    if (!draft.current && !parseMonth(draft.end)) problems.end = "Pick when you left, or tick that you work here now.";
    else if (!draft.current && order(draft.end) < order(draft.start)) problems.end = "This is before you started.";
    if (Object.keys(problems).length) return setErrors(problems);
    const role = {
      company: draft.company.trim(),
      title: draft.title.trim(),
      start: draft.start,
      end: draft.current ? "Present" : draft.end,
      summary: draft.summary.trim(),
    };
    const list = item ? profile.experience.map((e, i) => (i === index ? role : e)) : [...profile.experience, role];
    save({ experience: byRecency(list) });
  };

  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={item ? "Edit role" : "Add a role"}
      saving={saving}
      onSave={submit}
      extra={
        item && (
          <RemoveButton
            saving={saving}
            onClick={() => save({ experience: profile.experience.filter((_, i) => i !== index) })}
          />
        )
      }
    >
      <div className="space-y-4">
        <Input
          label="Title"
          value={draft.title}
          error={errors.title}
          onChange={(e) => set("title", e.target.value)}
          autoComplete="organization-title"
        />
        <Input
          label="Company"
          value={draft.company}
          error={errors.company}
          onChange={(e) => set("company", e.target.value)}
          autoComplete="organization"
        />
        <MonthYear label="Start" value={draft.start} error={errors.start} onChange={(v) => set("start", v)} />
        <Checkbox checked={draft.current} onChange={(v) => set("current", v)} label="I work here now" className="px-1" />
        {!draft.current && (
          <MonthYear label="End" value={draft.end} error={errors.end} onChange={(v) => set("end", v)} />
        )}
        <Textarea
          label="What you did"
          value={draft.summary}
          onChange={(e) => set("summary", e.target.value)}
          minRows={3}
          hint="What you owned and what changed because of you."
        />
      </div>
    </FormSheet>
  );
}

export function EducationSheet({ open, profile, index, onClose }) {
  const item = index >= 0 ? profile.education[index] : null;
  const latest = new Date().getFullYear();
  const { save, saving, errors, setErrors, clear } = useSaveProfile(onClose);
  const [draft, set] = useDraft(
    () => ({
      school: item?.school ?? "",
      degree: item?.degree ?? "",
      start: parseMonth(item?.start)?.year ?? null,
      end: parseMonth(item?.end)?.year ?? null,
      score: item?.score ?? "",
    }),
    clear,
  );

  const submit = () => {
    const problems = {};
    if (!draft.school.trim()) problems.school = "Add the college or school.";
    if (draft.start && draft.end && draft.end < draft.start) problems.end = "This is before you started.";
    if (Object.keys(problems).length) return setErrors(problems);
    const entry = {
      school: draft.school.trim(),
      degree: draft.degree.trim(),
      start: draft.start ? String(draft.start) : "",
      end: draft.end ? String(draft.end) : "",
      score: draft.score.trim(),
    };
    const list = item ? profile.education.map((e, i) => (i === index ? entry : e)) : [...profile.education, entry];
    save({ education: byRecency(list) });
  };

  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={item ? "Edit education" : "Add education"}
      saving={saving}
      onSave={submit}
      extra={
        item && (
          <RemoveButton
            saving={saving}
            onClick={() => save({ education: profile.education.filter((_, i) => i !== index) })}
          />
        )
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="College or school"
          value={draft.school}
          error={errors.school}
          onChange={(e) => set("school", e.target.value)}
          containerClassName="sm:col-span-2"
        />
        <Input
          label="Degree"
          value={draft.degree}
          onChange={(e) => set("degree", e.target.value)}
          hint="Like B.E. Computer Science"
          containerClassName="sm:col-span-2"
        />
        <Select label="Start year" value={draft.start} options={yearOptions(latest)} onChange={(v) => set("start", v)} />
        <Select
          label="End year"
          value={draft.end}
          options={yearOptions(latest + 6)}
          onChange={(v) => set("end", v)}
          error={errors.end}
          hint="Or when you expect to finish"
        />
        <Input label="Grade" value={draft.score} onChange={(e) => set("score", e.target.value)} hint="CGPA or percentage" />
      </div>
    </FormSheet>
  );
}
